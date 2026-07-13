"""Top-level pipeline orchestration.

Public entry point: :func:`run_pipeline`. Modal's ``@app.function`` wraps
this; the FastAPI HTTP layer validates input and calls it. Output is a
plain dict with R2 keys + public URLs so the caller (TS server) can
persist them on the ``VideoContent`` row.
"""

from __future__ import annotations

import logging
import shutil
import tempfile
from concurrent.futures import ThreadPoolExecutor, as_completed
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from . import r2
from .config import CloudflareConfig, WhisperConfig, load_cloudflare_config
from .ffmpeg import ProbeResult, extract_audio, grab_thumbnail, probe
from .hls import DEFAULT_RENDITIONS, Rendition, render_hls
from .progress import ProgressReporter
from .sprites import SpriteConfig, build_sprite
from .transcribe import (
    WhisperSettings,
    transcribe,
    write_transcript_text,
)
from .vtt import write_captions_webvtt

log = logging.getLogger(__name__)

# Concurrency for uploading many small HLS segment files to R2. boto3's
# ``put_object`` is blocking; a thread pool keeps the egress saturated
# without serializing 1000+ .ts uploads.
_UPLOAD_WORKERS = 16


@dataclass(frozen=True)
class PipelineRequest:
    content_id: str
    source_key: str  # R2 key for the source video (mp4 or m3u8 master)
    language: str | None = None
    skip_transcription: bool = False
    skip_thumbnails: bool = False
    skip_sprite: bool = False
    skip_hls: bool = False
    thumbnail_second: float | None = None
    sprite_interval_seconds: float | None = None
    hls_renditions: list[str] | None = None
    hls_segment_duration: int = 6

    def output_prefixes(self) -> dict[str, str]:
        return {
            "thumbnail": f"videos/thumbnails/{self.content_id}",
            "sprite": f"videos/thumbnails/{self.content_id}",
            "captions": f"videos/subtitles/{self.content_id}",
            "transcript": f"videos/transcriptions/{self.content_id}",
            "playlist": f"videos/playlist/{self.content_id}",
        }

    def selected_renditions(self) -> tuple[Rendition, ...]:
        if not self.hls_renditions:
            return DEFAULT_RENDITIONS
        from .hls import rendition_by_name

        return tuple(rendition_by_name(n) for n in self.hls_renditions)


@dataclass(frozen=True)
class PipelineOutput:
    content_id: str
    duration_seconds: float
    width: int
    height: int
    thumbnail_url: str | None
    thumbnail_size: int | None
    sprite_url: str | None
    sprite_vtt_url: str | None
    captions_url: str | None
    transcript_text_url: str | None
    playlist_url: str | None
    language: str | None


def run_pipeline(
    req: PipelineRequest,
    *,
    whisper_cfg: WhisperConfig,
    sprite_cfg: SpriteConfig,
    cf_cfg: CloudflareConfig | None = None,
) -> PipelineOutput:
    """Download source, generate assets, upload to R2, return public URLs."""
    workdir = Path(tempfile.mkdtemp(prefix=f"modal-video-{req.content_id}-"))
    try:
        return _run_in_workdir(
            req,
            workdir,
            whisper_cfg,
            sprite_cfg,
            cf_cfg or load_cloudflare_config(),
        )
    finally:
        shutil.rmtree(workdir, ignore_errors=True)


def _run_in_workdir(
    req: PipelineRequest,
    workdir: Path,
    whisper_cfg: WhisperConfig,
    sprite_cfg: SpriteConfig,
    cf_cfg: CloudflareConfig,
) -> PipelineOutput:
    # Per-step percentages the server mirrors into the BullMQ job. The
    # server's worker writes 5 % at start and 90/100 around this call,
    # so any value strictly in (5, 90) the server sees is treated as
    # "where Modal currently is". The progress events are pushed to a
    # Cloudflare Queue; the server's ``cloudflare-queue-consumer``
    # worker polls the queue every 1s and mirrors the value into the
    # BullMQ job progress. The reporter is a no-op when the
    # Cloudflare config is absent.
    with ProgressReporter(
        req.content_id,
        account_id=cf_cfg.account_id,
        queue_id=cf_cfg.queue_id,
        api_token=cf_cfg.api_token,
    ) as progress:
        progress.set(5, "start")

        source_local = workdir / _basename(req.source_key)
        log.info("[%s] downloading r2 key=%s", req.content_id, req.source_key)
        r2.download_to_file(req.source_key, str(source_local))
        progress.set(10, "downloaded")

        log.info("[%s] probing", req.content_id)
        probed: ProbeResult = probe(source_local)
        log.info(
            "[%s] probed duration=%.2fs %dx%d audio=%s",
            req.content_id,
            probed.duration_seconds,
            probed.width,
            probed.height,
            probed.has_audio,
        )
        progress.set(15, "probed")

        prefixes = req.output_prefixes()
        thumbnail_url: str | None = None
        thumbnail_size: int | None = None
        sprite_url: str | None = None
        sprite_vtt_url: str | None = None
        captions_url: str | None = None
        transcript_text_url: str | None = None
        playlist_url: str | None = None
        detected_language: str | None = None

        if not req.skip_thumbnails:
            thumbnail_url, thumbnail_size = _emit_main_thumbnail(
                source_local,
                probed,
                prefixes["thumbnail"],
                workdir,
                req.thumbnail_second,
            )
            progress.set(25, "thumbnail")

        if not req.skip_sprite:
            sprite_url, sprite_vtt_url = _emit_sprite(
                source_local,
                probed,
                prefixes["sprite"],
                workdir,
                sprite_cfg,
                req.sprite_interval_seconds,
            )
            progress.set(35, "sprite")

        if not req.skip_transcription and probed.has_audio:
            (
                captions_url,
                transcript_text_url,
                detected_language,
            ) = _emit_transcripts(
                source_local,
                prefixes["captions"],
                prefixes["transcript"],
                workdir,
                whisper_cfg,
                req.language,
            )
            progress.set(60, "transcribed")
        elif not probed.has_audio:
            log.info("[%s] no audio stream; skipping transcription", req.content_id)

        if not req.skip_hls:
            playlist_url, rendition_names, segment_counts = _emit_hls(
                source_local,
                probed,
                prefixes["playlist"],
                workdir,
                req.selected_renditions(),
                req.hls_segment_duration,
            )
            log.info(
                "[%s] hls renditions=%s segments=%s",
                req.content_id,
                rendition_names,
                segment_counts,
            )
            progress.set(80, "hls-rendered")

        # HLS uploads are the last long pole. The server anchors 90 % to
        # "Modal call returned" — we set 88 right before returning so a slow
        # upload doesn't visibly snap back from a higher in-flight value.
        progress.set(88, "uploads-done")

        return PipelineOutput(
            content_id=req.content_id,
            duration_seconds=probed.duration_seconds,
            width=probed.width,
            height=probed.height,
            thumbnail_url=thumbnail_url,
            thumbnail_size=thumbnail_size,
            sprite_url=sprite_url,
            sprite_vtt_url=sprite_vtt_url,
            captions_url=captions_url,
            transcript_text_url=transcript_text_url,
            playlist_url=playlist_url,
            language=detected_language,
        )


def _emit_main_thumbnail(
    source_local: Path,
    probed: ProbeResult,
    prefix: str,
    workdir: Path,
    override_second: float | None,
) -> tuple[str, int]:
    target = max(min(override_second or 1.0, probed.duration_seconds - 0.1), 0.0)
    out_path = workdir / "thumbnail.jpg"
    grab_thumbnail(source_local, out_path, second=target)
    size = out_path.stat().st_size
    key = f"{prefix}/main.jpg"
    url = r2.upload_file(
        key=key,
        source_path=str(out_path),
        content_type="image/jpeg",
        cache_control="public, max-age=31536000, immutable",
    )
    return url, size


def _emit_sprite(
    source_local: Path,
    probed: ProbeResult,
    prefix: str,
    workdir: Path,
    sprite_cfg: SpriteConfig,
    interval_seconds: float | None,
) -> tuple[str, str]:
    out_image = workdir / "sprite.jpg"
    out_vtt = workdir / "sprite.vtt"
    build_sprite(
        video_path=source_local,
        duration_seconds=probed.duration_seconds,
        out_image=out_image,
        out_vtt=out_vtt,
        cfg=sprite_cfg,
        interval_seconds=interval_seconds,
    )
    image_key = f"{prefix}/sprite.jpg"
    vtt_key = f"{prefix}/sprite.vtt"
    image_url = r2.upload_file(
        key=image_key,
        source_path=str(out_image),
        content_type="image/jpeg",
        cache_control="public, max-age=31536000, immutable",
    )
    vtt_url = r2.upload_file(
        key=vtt_key,
        source_path=str(out_vtt),
        content_type="text/vtt",
        cache_control="public, max-age=3600",
    )
    return image_url, vtt_url


def _emit_transcripts(
    source_local: Path,
    captions_prefix: str,
    transcript_prefix: str,
    workdir: Path,
    whisper_cfg: WhisperConfig,
    language_hint: str | None,
) -> tuple[str, str, str]:
    """Transcribe the source audio. Returns (captions_url, transcript_text_url,
    detected_language). The audio WAV is extracted to a local tempfile, fed
    to faster-whisper, and never uploaded to R2 — the workdir is cleaned up
    when ``run_pipeline`` returns. We write one plain-text transcript to R2;
    the structured JSON is intentionally omitted (no UI consumer)."""
    audio_path = workdir / "audio.wav"
    log.info("extracting audio (local only, never uploaded)")
    extract_audio(source_local, audio_path)

    payload = transcribe(
        audio_path,
        settings=WhisperSettings(
            model=whisper_cfg.model,
            device=whisper_cfg.device,
            compute_type=whisper_cfg.compute_type,
        ),
        language=language_hint,
    )
    log.info(
        "transcribed language=%s segments=%d",
        payload.get("language"),
        len(payload.get("segments", [])),
    )

    vtt_path = workdir / "captions.vtt"
    write_captions_webvtt(payload["segments"], vtt_path)

    txt_path = workdir / "transcript.txt"
    write_transcript_text(
        payload["segments"],
        txt_path,
        header={
            "language": payload.get("language"),
            "duration": payload.get("duration"),
            "segments": len(payload.get("segments", [])),
        },
    )

    captions_url = r2.upload_file(
        key=f"{captions_prefix}/captions.vtt",
        source_path=str(vtt_path),
        content_type="text/vtt",
        cache_control="public, max-age=3600",
    )
    transcript_text_url = r2.upload_file(
        key=f"{transcript_prefix}/transcript.txt",
        source_path=str(txt_path),
        content_type="text/plain; charset=utf-8",
        cache_control="public, max-age=3600",
    )
    detected = payload.get("language") or language_hint or "auto"
    return captions_url, transcript_text_url, detected


def _emit_hls(
    source_local: Path,
    probed: ProbeResult,
    prefix: str,
    workdir: Path,
    renditions: tuple[Rendition, ...],
    segment_duration: int,
) -> tuple[str, list[str], dict[str, int]]:
    """Encode HLS and upload every produced file (master, variants, segments)."""
    out_dir = workdir / "hls"
    info = render_hls(
        source_local,
        out_dir,
        renditions=renditions,
        segment_duration=segment_duration,
    )
    files = sorted(p for p in out_dir.rglob("*") if p.is_file())
    log.info(
        "[hls] uploading %d files (master + variants + segments) to R2",
        len(files),
    )
    with ThreadPoolExecutor(max_workers=_UPLOAD_WORKERS) as ex:
        futures = {ex.submit(_upload_hls_file, prefix, out_dir, path): path for path in files}
        for fut in as_completed(futures):
            fut.result()  # surface any exception

    return (
        f"{prefix}/master.m3u8",
        list(info["renditions"]),
        dict(info["segment_counts"]),
    )


def _upload_hls_file(prefix: str, hls_root: Path, path: Path) -> str:
    """Upload one HLS artifact, preserving the nested layout under ``prefix``.

    ``path`` lives anywhere under ``hls_root`` (which itself sits inside
    the workdir). We compute the key as ``prefix/{rel}`` so the relative
    URLs inside the playlists resolve against the CDN. With the new
    structure this means uploads land at:

        {prefix}/master.m3u8
        {prefix}/resolutions/<r>/index.m3u8
        {prefix}/resolutions/<r>/seg_NNNNN.ts
        {prefix}/audio/index.m3u8
        {prefix}/audio/seg_NNNNN.ts
    """
    rel = path.relative_to(hls_root).as_posix()
    key = f"{prefix}/{rel}"
    suffix = path.suffix.lower()
    if suffix == ".m3u8":
        content_type = "application/vnd.apple.mpegurl"
        cache = "public, max-age=60"
    elif suffix == ".ts":
        content_type = "video/mp2t"
        cache = "public, max-age=31536000, immutable"
    else:
        content_type = "application/octet-stream"
        cache = "public, max-age=31536000, immutable"
    return r2.upload_file(
        key=key,
        source_path=str(path),
        content_type=content_type,
        cache_control=cache,
    )


def _basename(key: str) -> str:
    name = key.rsplit("/", 1)[-1]
    return name or "source.mp4"


def pipeline_result_to_dict(out: PipelineOutput) -> dict[str, Any]:
    return {
        "contentId": out.content_id,
        "durationSeconds": out.duration_seconds,
        "width": out.width,
        "height": out.height,
        "thumbnailUrl": out.thumbnail_url,
        "thumbnailSize": out.thumbnail_size,
        "spriteUrl": out.sprite_url,
        "spriteVttUrl": out.sprite_vtt_url,
        "captionsUrl": out.captions_url,
        "transcriptTextUrl": out.transcript_text_url,
        "playlistUrl": out.playlist_url,
        "language": out.language,
    }
