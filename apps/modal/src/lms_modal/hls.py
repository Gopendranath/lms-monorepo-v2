"""HLS multi-rendition encoder.

Builds an ABR ladder (480p / 720p / 1080p / 4K by default) with a single
ffmpeg pass using ``-filter_complex`` and ``-var_stream_map``. We use:

- libx264 with ``preset=slow`` (CPU) — better compression than NVENC for
  the same bitrate, no GPU cost. 30-min source encodes in ~20-30 min on
  a 16-core container.
- 6-second segments with ``independent_segments`` so each GOP starts with
  a keyframe. Keyframe interval = 2x segment for clean HLS cuts.
- MPEG-TS segments (max browser/player compat). Switch to fMP4 later
  if we want HEVC or DRM.
- **Separated audio rendition.** Video variants carry video-only TS
  segments and reference a single shared audio group via ``EXT-X-MEDIA``.
  This lets the player switch bitrate without re-buffering audio and
  keeps audio at a constant bitrate independent of resolution.

The ffmpeg output directory layout is preserved as-is when uploading to
R2, then reorganized into the final shape below::

    videos/playlist/{id}/master.m3u8
    videos/playlist/{id}/resolutions/480p/index.m3u8
    videos/playlist/{id}/resolutions/480p/seg_00001.ts
    ...
    videos/playlist/{id}/resolutions/4k/seg_00140.ts
    videos/playlist/{id}/audio/index.m3u8
    videos/playlist/{id}/audio/seg_00001.ts
    ...
    videos/playlist/{id}/audio/seg_00140.ts

Because the master + variant playlists reference each other with relative
paths, the player resolves them against the master's CDN URL with no URL
rewriting needed on the server side.
"""

from __future__ import annotations

import logging
import re
import subprocess
from dataclasses import dataclass
from pathlib import Path

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class Rendition:
    name: str  # short slug used in the variant playlist name
    width: int
    height: int
    video_bitrate: str
    maxrate: str
    bufsize: str
    audio_bitrate: str


# Conservative ladder. Tweak the 4K cap upward if you have the egress
# budget; some platforms ship 20-25 Mbps for 4K HEVC HDR.
DEFAULT_RENDITIONS: tuple[Rendition, ...] = (
    Rendition("480p", 854, 480, "800k", "900k", "1200k", "96k"),
    Rendition("720p", 1280, 720, "2500k", "2800k", "3500k", "128k"),
    Rendition("1080p", 1920, 1080, "5000k", "5500k", "7500k", "192k"),
    Rendition("4k", 3840, 2160, "15000k", "16500k", "22000k", "192k"),
)


# Audio rendition is rendered once and shared across all video variants via
# the HLS audio group (``EXT-X-MEDIA``). 192 kbps AAC is overkill for voice
# but cheap on storage and gives headroom for music.
AUDIO_GROUP_ID = "aud"
AUDIO_RENDITION_NAME = "audio"


def rendition_by_name(name: str) -> Rendition:
    for r in DEFAULT_RENDITIONS:
        if r.name == name:
            return r
    raise ValueError(f"Unknown rendition {name!r}. Known: {[r.name for r in DEFAULT_RENDITIONS]}")


def render_hls(
    source_path: str | Path,
    output_dir: str | Path,
    *,
    renditions: tuple[Rendition, ...] = DEFAULT_RENDITIONS,
    segment_duration: int = 6,
    crf: int = 20,
    preset: str = "slow",
) -> dict:
    """Encode ``source_path`` into a multi-rendition HLS package at ``output_dir``.

    Encodes video-only segments per resolution plus a single shared audio
    rendition. The raw ffmpeg output is reorganized in-place into the
    canonical layout (see module docstring) before this returns.

    Returns metadata describing what was produced. Raises ``subprocess.CalledProcessError``
    if ffmpeg exits non-zero. The directory must not exist (we create it).
    """
    if not renditions:
        raise ValueError("at least one rendition is required")
    if segment_duration < 2 or segment_duration > 30:
        raise ValueError("segment_duration must be in [2, 30]")

    source_path = Path(source_path)
    output_dir = Path(output_dir)
    if output_dir.exists():
        # wipe so a re-run doesn't pick up stale segments
        for child in output_dir.iterdir():
            if child.is_dir():
                for sub in child.rglob("*"):
                    if sub.is_file():
                        sub.unlink()
                child.rmdir()
            else:
                child.unlink()
    else:
        output_dir.mkdir(parents=True, exist_ok=True)

    n = len(renditions)
    splits = "".join(f"[v{i}]" for i in range(n))
    scales = ";".join(
        (
            f"[v{i}]scale=w={r.width}:h={r.height}:force_original_aspect_ratio=decrease,"
            f"pad={r.width}:{r.height}:(ow-iw)/2:(oh-ih)/2,setsar=1[v{i}out]"
        )
        for i, r in enumerate(renditions)
    )
    filter_complex = f"[0:v]split={n}{splits};{scales}"

    gop = segment_duration * 30  # assume 30fps source; keyframe every segment
    codec_args: list[str] = []
    for i, r in enumerate(renditions):
        codec_args += [
            "-map",
            f"[v{i}out]",
            f"-c:v:{i}",
            "libx264",
            f"-preset:v:{i}",
            preset,
            f"-crf:v:{i}",
            str(crf),
            f"-b:v:{i}",
            r.video_bitrate,
            f"-maxrate:v:{i}",
            r.maxrate,
            f"-bufsize:v:{i}",
            r.bufsize,
            f"-g:v:{i}",
            str(gop),
            f"-keyint_min:v:{i}",
            str(gop),
            f"-sc_threshold:v:{i}",
            "0",
            f"-pix_fmt:v:{i}",
            "yuv420p",
            "-x264-params",
            f"keyint={gop}:min-keyint={gop}:scenecut=0",
        ]

    # Single shared audio rendition. Use the highest video variant's
    # audio bitrate as the ceiling — keeps the ladder consistent and
    # avoids re-encoding audio for each resolution.
    audio_bitrate = max(r.audio_bitrate for r in renditions)
    codec_args += [
        "-map",
        "a:0?",
        "-c:a",
        "aac",
        "-b:a",
        audio_bitrate,
        "-ac",
        "2",
        "-ar",
        "48000",
    ]

    # var_stream_map: video streams tagged with the audio group, plus a
    # single shared audio rendition. Output playlist names become
    # stream_video_<res>.m3u8 and stream_audio.m3u8.
    #
    # NB: the HLS muxer indexes streams per-type (``v:N`` is the Nth video
    # output stream, ``a:N`` is the Nth audio output stream), not globally.
    # With one audio mapping the audio index is always ``a:0``.
    var_stream_map = " ".join(
        f"v:{i},agroup:{AUDIO_GROUP_ID},name:video_{r.name}" for i, r in enumerate(renditions)
    ) + (f" a:0,agroup:{AUDIO_GROUP_ID},default:yes,language:eng,name:{AUDIO_RENDITION_NAME}")

    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-i",
        str(source_path),
        "-filter_complex",
        filter_complex,
        *codec_args,
        "-f",
        "hls",
        "-hls_time",
        str(segment_duration),
        "-hls_playlist_type",
        "vod",
        "-hls_flags",
        "independent_segments",
        "-hls_segment_type",
        "mpegts",
        "-master_pl_name",
        "master.m3u8",
        # ``seg_<name>_NNNNN.ts`` is what ffmpeg emits by default with
        # ``%v`` being the variant name (e.g. ``video_480p``).
        "-hls_segment_filename",
        str(output_dir / "seg_%v_%05d.ts"),
        "-var_stream_map",
        var_stream_map,
        str(output_dir / "stream_%v.m3u8"),
    ]

    log.info("ffmpeg HLS start: %d renditions, segment=%ds", n, segment_duration)
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        log.error("ffmpeg HLS failed:\n%s", proc.stderr[-4000:])
        raise subprocess.CalledProcessError(
            proc.returncode, cmd, output=proc.stdout, stderr=proc.stderr
        )

    master = output_dir / "master.m3u8"
    if not master.exists():
        raise RuntimeError(f"ffmpeg did not produce master.m3u8 at {master}")

    # Move/rename into the canonical layout. Must run after ffmpeg exits
    # so it doesn't race with the writer.
    segment_counts = _reorganize_output(output_dir, renditions)

    log.info(
        "ffmpeg HLS done: renditions=%s, segments=%s",
        [r.name for r in renditions],
        segment_counts,
    )
    return {
        "renditions": [r.name for r in renditions],
        "segment_duration": segment_duration,
        "segment_counts": segment_counts,
        "output_dir": str(output_dir),
    }


def _reorganize_output(
    output_dir: Path,
    renditions: tuple[Rendition, ...],
) -> dict[str, int]:
    """Move flat ffmpeg output into ``resolutions/<r>/`` and ``audio/``.

    Rewrites each playlist so segments are referenced by their new
    short name (``seg_NNNNN.ts``) and so video playlists declare the
    shared audio group. Rewrites the master to point at the new
    ``resolutions/<r>/index.m3u8`` paths with the audio rendition
    declared via ``EXT-X-MEDIA``.
    """
    resolutions_dir = output_dir / "resolutions"
    audio_dir = output_dir / "audio"
    resolutions_dir.mkdir(exist_ok=True)
    audio_dir.mkdir(exist_ok=True)

    counts: dict[str, int] = {}

    for r in renditions:
        rdir = resolutions_dir / r.name
        rdir.mkdir(exist_ok=True)

        src_playlist = output_dir / f"stream_video_{r.name}.m3u8"
        dst_playlist = rdir / "index.m3u8"
        if not src_playlist.exists():
            raise RuntimeError(f"ffmpeg did not produce {src_playlist.name} for rendition {r.name}")

        # Move segments first so we can rewrite the playlist to point at
        # the new short names without ambiguity.
        moved = _move_segments(
            output_dir,
            prefix=f"seg_video_{r.name}_",
            target_dir=rdir,
        )
        counts[r.name] = moved

        # Rewrite the playlist: strip the ``video_<res>_`` segment prefix
        # and declare the shared audio group.
        body = src_playlist.read_text(encoding="utf-8")
        body = re.sub(
            rf"seg_video_{re.escape(r.name)}_(\d{{5}})\.ts",
            r"seg_\1.ts",
            body,
        )
        body = _inject_audio_media_tag(body, rel_uri="../../audio/index.m3u8")
        dst_playlist.write_text(body, encoding="utf-8")
        src_playlist.unlink()

    # Audio rendition
    src_audio_playlist = output_dir / f"stream_{AUDIO_RENDITION_NAME}.m3u8"
    dst_audio_playlist = audio_dir / "index.m3u8"
    if not src_audio_playlist.exists():
        raise RuntimeError(f"ffmpeg did not produce {src_audio_playlist.name} for audio rendition")
    moved_audio = _move_segments(
        output_dir,
        prefix=f"seg_{AUDIO_RENDITION_NAME}_",
        target_dir=audio_dir,
    )
    counts[AUDIO_RENDITION_NAME] = moved_audio
    body = src_audio_playlist.read_text(encoding="utf-8")
    body = re.sub(
        rf"seg_{re.escape(AUDIO_RENDITION_NAME)}_(\d{{5}})\.ts",
        r"seg_\1.ts",
        body,
    )
    dst_audio_playlist.write_text(body, encoding="utf-8")
    src_audio_playlist.unlink()

    # Master playlist: rewrite URIs to point at resolutions/<r>/index.m3u8
    # and add the EXT-X-MEDIA for the shared audio group.
    master = output_dir / "master.m3u8"
    body = master.read_text(encoding="utf-8")
    for r in renditions:
        body = re.sub(
            rf"stream_video_{re.escape(r.name)}\.m3u8",
            f"resolutions/{r.name}/index.m3u8",
            body,
        )
    body = re.sub(
        rf"stream_{AUDIO_RENDITION_NAME}\.m3u8",
        "audio/index.m3u8",
        body,
    )
    # The muxer emits its own EXT-X-MEDIA at the top; replace it with
    # ours so the URI points at the new audio/index.m3u8 path. The
    # muxer also adds AUDIO="aud" to EXT-X-STREAM-INF, which we leave
    # alone so the binding survives.
    body = _ensure_audio_group(body, rel_uri="audio/index.m3u8")
    master.write_text(body, encoding="utf-8")

    return counts


def _move_segments(output_dir: Path, prefix: str, target_dir: Path) -> int:
    """Move all ``<prefix>NNNNN.ts`` from output_dir into target_dir, renamed to
    ``seg_NNNNN.ts``. Returns the number of segments moved."""
    moved = 0
    for src in output_dir.glob(f"{prefix}*.ts"):
        suffix = src.name[len(prefix) :]  # ``00001.ts``
        dst = target_dir / f"seg_{suffix}"
        src.rename(dst)
        moved += 1
    return moved


_AUDIO_MEDIA_TAG = (
    f'#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="{AUDIO_GROUP_ID}",'
    f'NAME="English",DEFAULT=YES,AUTOSELECT=YES,LANGUAGE="en",URI="{{uri}}"'
)


def _inject_audio_media_tag(playlist_body: str, *, rel_uri: str) -> str:
    """Insert the EXT-X-MEDIA audio tag at the top of a media playlist,
    after the M3U header and any existing M3U+META lines but before the
    first ``#EXT-X-VERSION`` or segment line."""
    tag = _AUDIO_MEDIA_TAG.format(uri=rel_uri)
    lines = playlist_body.splitlines()
    insert_at = 0
    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("#EXT-X-MEDIA"):
            # Replace in place if muxer already emitted one.
            lines[i] = tag
            return "\n".join(lines) + "\n"
        if stripped.startswith("#EXT-X-") and not stripped.startswith("#EXTM3U"):
            insert_at = i
            break
    lines.insert(insert_at, tag)
    return "\n".join(lines) + "\n"


def _ensure_audio_group(master_body: str, *, rel_uri: str) -> str:
    """Make sure the master playlist declares the audio group and that
    every ``#EXT-X-STREAM-INF`` references it. The HLS muxer normally
    emits the right tags, but we rebuild the URI so it points at
    ``audio/index.m3u8`` after the rename."""
    tag = _AUDIO_MEDIA_TAG.format(uri=rel_uri)
    lines = master_body.splitlines()
    saw_audio_media = False
    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("#EXT-X-MEDIA") and AUDIO_GROUP_ID in stripped:
            lines[i] = tag
            saw_audio_media = True
        elif stripped.startswith("#EXT-X-STREAM-INF"):
            if f'AUDIO="{AUDIO_GROUP_ID}"' not in stripped:
                # Append the attribute before the trailing comma/space
                lines[i] = stripped.rstrip() + f',AUDIO="{AUDIO_GROUP_ID}"'
    if not saw_audio_media:
        # Insert after the version header so it's a valid HLS doc.
        insert_at = 0
        for i, line in enumerate(lines):
            if line.strip().startswith("#EXT-X-VERSION"):
                insert_at = i + 1
                break
        lines.insert(insert_at, tag)
    return "\n".join(lines) + "\n"
