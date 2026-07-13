"""ffmpeg/ffprobe wrappers for the pipeline.

Stdlib only; no Modal imports. The actual ffmpeg/ffprobe binaries are
expected to be on ``$PATH`` — on Modal they are installed by ``apt_install``
in ``app.py``.
"""

from __future__ import annotations

import json
import logging
import shutil
import subprocess
from dataclasses import dataclass
from pathlib import Path

log = logging.getLogger(__name__)

FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
FFPROBE = shutil.which("ffprobe") or "ffprobe"


@dataclass(frozen=True)
class ProbeResult:
    duration_seconds: float
    width: int
    height: int
    has_audio: bool
    fps: float


def probe(video_path: str | Path) -> ProbeResult:
    cmd = [
        FFPROBE,
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        str(video_path),
    ]
    out = subprocess.run(cmd, capture_output=True, text=True, check=True).stdout
    data = json.loads(out)

    duration = float(data.get("format", {}).get("duration") or 0.0)
    width = 0
    height = 0
    fps = 0.0
    has_audio = False
    for stream in data.get("streams", []):
        codec_type = stream.get("codec_type")
        if codec_type == "video":
            width = int(stream.get("width") or 0)
            height = int(stream.get("height") or 0)
            raw_rate = stream.get("r_frame_rate") or "0/1"
            try:
                num, den = raw_rate.split("/")
                fps = float(num) / float(den) if float(den) else 0.0
            except (ValueError, ZeroDivisionError):
                fps = 0.0
        elif codec_type == "audio":
            has_audio = True

    return ProbeResult(
        duration_seconds=duration,
        width=width,
        height=height,
        has_audio=has_audio,
        fps=fps,
    )


def extract_audio(video_path: str | Path, audio_path: str | Path) -> None:
    """Extract a 16 kHz mono WAV ready for Whisper."""
    cmd = [
        FFMPEG,
        "-y",
        "-i",
        str(video_path),
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-f",
        "wav",
        str(audio_path),
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def grab_thumbnail(video_path: str | Path, out_path: str | Path, *, second: float) -> None:
    cmd = [
        FFMPEG,
        "-y",
        "-ss",
        f"{max(second, 0):.3f}",
        "-i",
        str(video_path),
        "-frames:v",
        "1",
        "-q:v",
        "2",
        str(out_path),
    ]
    subprocess.run(cmd, capture_output=True, check=True)


def grab_thumbnails_at_times(
    video_path: str | Path,
    out_pattern: str | Path,
    times: list[float],
    *,
    width: int,
    height: int,
) -> list[Path]:
    """Capture one frame per timestamp into files matching ``out_pattern``.

    ``out_pattern`` must contain ``%d`` (printf-style). Each frame is scaled
    to ``width x height`` to keep file sizes tiny (the sprite collages these).
    Returns the list of created paths in input order. Frames are extracted
    one ffmpeg invocation per timestamp; per-frame filters can't be expressed
    cleanly in a single ``-vf`` chain.
    """
    if not times:
        return []
    out_pattern = str(out_pattern)
    paths: list[Path] = []
    for idx, t in enumerate(times):
        p = Path(out_pattern % idx)
        p.parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            FFMPEG,
            "-y",
            "-ss",
            f"{max(t, 0):.3f}",
            "-i",
            str(video_path),
            "-vf",
            f"scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height}",
            "-frames:v",
            "1",
            "-q:v",
            "2",
            str(p),
        ]
        log.debug("frame %d at %.3fs -> %s", idx, t, p)
        subprocess.run(cmd, capture_output=True, check=True)
        paths.append(p)
    return paths
