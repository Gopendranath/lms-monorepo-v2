"""faster-whisper transcription wrapper.

The model is loaded lazily per worker process and cached at module level
so multiple invocations on the same Modal container reuse it. We pick
``int8`` compute by default to fit on T4; for ``large-v3`` we'd want
``float16`` on a bigger GPU.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Any

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class WhisperSettings:
    model: str
    device: str
    compute_type: str


@lru_cache(maxsize=4)
def _get_model(settings: WhisperSettings):
    from faster_whisper import WhisperModel

    log.info(
        "loading whisper model=%s device=%s compute=%s",
        settings.model,
        settings.device,
        settings.compute_type,
    )
    return WhisperModel(
        settings.model,
        device=settings.device,
        compute_type=settings.compute_type,
    )


def transcribe(
    audio_path: str | Path,
    *,
    settings: WhisperSettings,
    language: str | None = None,
    vad_filter: bool = True,
) -> dict[str, Any]:
    """Transcribe ``audio_path`` (a 16 kHz mono WAV) and return a JSON-serializable
    payload containing the full text, per-segment timing, and detected language.

    The ``segments`` field is a list of dicts with ``start``, ``end``, ``text``,
    plus ``words`` (per-word timing, may be empty if word_timestamps=False) and
    ``avg_logprob`` / ``no_speech_prob`` for downstream quality gating.
    """
    model = _get_model(settings)
    segments_iter, info = model.transcribe(
        str(audio_path),
        language=language,
        vad_filter=vad_filter,
        word_timestamps=True,
    )
    segments: list[dict[str, Any]] = []
    full_text_parts: list[str] = []
    for seg in segments_iter:
        words = [
            {
                "start": float(w.start),
                "end": float(w.end),
                "word": w.word,
                "probability": float(w.probability),
            }
            for w in (seg.words or [])
        ]
        text = seg.text.strip()
        segments.append(
            {
                "id": seg.id,
                "start": float(seg.start),
                "end": float(seg.end),
                "text": text,
                "avg_logprob": float(seg.avg_logprob),
                "no_speech_prob": float(seg.no_speech_prob),
                "words": words,
            }
        )
        if text:
            full_text_parts.append(text)
    payload = {
        "language": info.language,
        "language_probability": float(info.language_probability),
        "duration": float(info.duration),
        "text": " ".join(full_text_parts).strip(),
        "segments": segments,
    }
    return payload


def write_transcript_text(
    segments: list[dict[str, Any]],
    out_path: str | Path,
    *,
    header: dict[str, Any] | None = None,
) -> None:
    """Write a human-readable plain-text transcript.

    One paragraph per segment, blank line between paragraphs. Whitespace
    inside each segment is collapsed; empty segments are skipped. An
    optional ``header`` dict is prepended as ``# key: value`` lines for
    tooling that wants to round-trip metadata.
    """
    out_path = Path(out_path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    parts: list[str] = []
    if header:
        for key, value in header.items():
            parts.append(f"# {key}: {value}")
    for seg in segments:
        text = " ".join(str(seg.get("text") or "").split())
        if text:
            parts.append(text)
    out_path.write_text("\n\n".join(parts) + "\n", encoding="utf-8")
