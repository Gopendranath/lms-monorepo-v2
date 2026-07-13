"""Hover-preview sprite sheet + WebVTT cue file.

Generates an N x M grid of thumbnails from the source video and a VTT file
that maps each timestamp to a ``#xywh=`` region of the sprite. The standard
``video.js``/HLS.js hover-preview idiom: a single sprite image plus a
small cue sheet keeps the player light while still giving scrub-bar
thumbnails on hover.

We never use seek-based I/O on 4K input — instead we ffmpeg-seek to N
timestamps in parallel-bounded passes, scale down to thumb size, and
``Pillow`` pastes them onto a grid.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path

from PIL import Image

from .ffmpeg import grab_thumbnails_at_times
from .vtt import write_webvtt

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class SpriteConfig:
    cols: int
    rows: int
    thumb_width: int
    thumb_height: int
    interval_seconds: float | None = None  # None = auto from cols*rows

    @property
    def tile_count(self) -> int:
        return self.cols * self.rows

    @property
    def sheet_width(self) -> int:
        return self.cols * self.thumb_width

    @property
    def sheet_height(self) -> int:
        return self.rows * self.thumb_height


def evenly_spaced_times(duration_seconds: float, count: int) -> list[float]:
    """Return ``count`` timestamps in [0, duration). Never returns duplicate
    or negative values; the first is always 0.0 and the last is bounded
    just below the duration so the frame exists."""
    if count <= 0 or duration_seconds <= 0:
        return []
    if count == 1:
        return [0.0]
    last = max(duration_seconds - 0.1, 0.0)
    step = last / (count - 1)
    return [i * step for i in range(count)]


def build_sprite(
    *,
    video_path: str | Path,
    duration_seconds: float,
    out_image: str | Path,
    out_vtt: str | Path,
    cfg: SpriteConfig,
    interval_seconds: float | None = None,
) -> dict:
    """Build the sprite sheet image + companion WebVTT.

    ``interval_seconds`` overrides the default even-spacing if the caller
    wants a fixed scrubbing granularity (e.g. one thumb every 5s).
    Returns metadata describing the produced artifacts.
    """
    out_image = Path(out_image)
    out_vtt = Path(out_vtt)
    out_image.parent.mkdir(parents=True, exist_ok=True)
    out_vtt.parent.mkdir(parents=True, exist_ok=True)

    if interval_seconds and interval_seconds > 0:
        count = max(1, int(duration_seconds / interval_seconds))
        times = [i * interval_seconds for i in range(count)]
    else:
        times = evenly_spaced_times(duration_seconds, cfg.tile_count)
    # Cap to grid capacity to keep the layout predictable.
    times = times[: cfg.tile_count]
    while len(times) < cfg.tile_count:
        times.append(times[-1] if times else 0.0)

    log.info("sprite: capturing %d frames", len(times))
    frames = grab_thumbnails_at_times(
        video_path,
        str(out_image.with_suffix("")) + "-%d.jpg",
        times,
        width=cfg.thumb_width,
        height=cfg.thumb_height,
    )

    sheet = Image.new("RGB", (cfg.sheet_width, cfg.sheet_height), color=(0, 0, 0))
    for idx, frame_path in enumerate(frames):
        with Image.open(frame_path) as im:
            im = im.convert("RGB")
            if im.size != (cfg.thumb_width, cfg.thumb_height):
                im = im.resize((cfg.thumb_width, cfg.thumb_height), Image.LANCZOS)
            col = idx % cfg.cols
            row = idx // cfg.cols
            sheet.paste(im, (col * cfg.thumb_width, row * cfg.thumb_height))
    sheet.save(out_image, format="JPEG", quality=82, optimize=True)

    cues = _build_cues(times, cfg)
    write_webvtt(cues, out_vtt)

    return {
        "image_key": out_image.name,
        "vtt_key": out_vtt.name,
        "tile_count": len(times),
        "interval_seconds": (
            interval_seconds if interval_seconds else (duration_seconds / max(len(times) - 1, 1))
        ),
    }


def _build_cues(times: list[float], cfg: SpriteConfig) -> list[dict]:
    """Each cue maps a 1-second window around a timestamp to an xywh region
    of the sprite. The last cue extends to +inf so the scrubber keeps the
    final frame visible past the last sampled timestamp."""
    cues: list[dict] = []
    for idx, t in enumerate(times):
        col = idx % cfg.cols
        row = idx // cfg.cols
        x = col * cfg.thumb_width
        y = row * cfg.thumb_height
        next_t = times[idx + 1] if idx + 1 < len(times) else t + 1.0
        cues.append(
            {
                "start": t,
                "end": next_t,
                "image_x": x,
                "image_y": y,
                "image_w": cfg.thumb_width,
                "image_h": cfg.thumb_height,
            }
        )
    return cues
