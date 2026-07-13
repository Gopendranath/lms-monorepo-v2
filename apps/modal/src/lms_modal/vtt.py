"""WebVTT writers for cues (sprite preview) and captions (whisper output)."""

from __future__ import annotations

from pathlib import Path


def _format_timestamp(seconds: float) -> str:
    """WebVTT timestamps are ``HH:MM:SS.mmm``. Negative or NaN safe."""
    if seconds < 0 or seconds != seconds:  # NaN check
        seconds = 0.0
    total_ms = int(round(seconds * 1000))
    hours, rem = divmod(total_ms, 3_600_000)
    minutes, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d}.{ms:03d}"


def write_webvtt(cues: list[dict], out_path: str | Path) -> None:
    """Write a sprite-preview WebVTT. ``cues`` items must include
    ``start``, ``end``, ``image_x``, ``image_y``, ``image_w``, ``image_h``."""
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    lines = ["WEBVTT", ""]
    for idx, cue in enumerate(cues, start=1):
        start = _format_timestamp(cue["start"])
        end = _format_timestamp(cue["end"])
        x = cue["image_x"]
        y = cue["image_y"]
        w = cue["image_w"]
        h = cue["image_h"]
        lines.append(str(idx))
        lines.append(f"{start} --> {end}")
        lines.append(f"#{x},{y},{w},{h}")
        lines.append("")
    out_path.write_text("\n".join(lines), encoding="utf-8")


def write_captions_webvtt(
    segments: list[dict],
    out_path: str | Path,
    *,
    max_chars_per_line: int = 80,
) -> None:
    """Write a captions WebVTT from whisper-style segments.

    Each segment must have ``start``, ``end``, and ``text``. We collapse
    intra-segment line breaks and softly wrap long lines on word boundaries.
    """
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    lines = ["WEBVTT", ""]
    for idx, seg in enumerate(segments, start=1):
        start = _format_timestamp(float(seg["start"]))
        end = _format_timestamp(float(seg["end"]))
        text = " ".join(str(seg.get("text") or "").split())
        wrapped = _wrap_text(text, max_chars_per_line)
        if not wrapped.strip():
            continue
        lines.append(str(idx))
        lines.append(f"{start} --> {end}")
        lines.extend(wrapped.splitlines() or [""])
        lines.append("")
    out_path.write_text("\n".join(lines), encoding="utf-8")


def _wrap_text(text: str, max_chars: int) -> str:
    if len(text) <= max_chars:
        return text
    words = text.split(" ")
    lines: list[str] = []
    current: list[str] = []
    current_len = 0
    for w in words:
        if current and current_len + 1 + len(w) > max_chars:
            lines.append(" ".join(current))
            current = [w]
            current_len = len(w)
        else:
            current.append(w)
            current_len += (1 if current_len else 0) + len(w)
    if current:
        lines.append(" ".join(current))
    return "\n".join(lines)
