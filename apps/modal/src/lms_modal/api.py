"""FastAPI app exposing the pipeline over HTTP for local dev + Modal.

Used in two modes:

1. Local dev: ``uv run lms-modal-dev`` or ``uv run modal serve src/lms_modal/app.py``
   runs uvicorn against this app so you can iterate without deploying.
2. Modal: ``@modal.asgi_app()`` wraps :func:`make_app` so the deployed Modal app
   serves this same FastAPI surface from a CPU container.
"""

from __future__ import annotations

import logging
import os
from typing import Any

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

log = logging.getLogger(__name__)


class ProcessRequest(BaseModel):
    contentId: str = Field(..., min_length=1, max_length=128)
    sourceKey: str = Field(..., min_length=1, max_length=512)
    language: str | None = None
    skipTranscription: bool = False
    skipThumbnails: bool = False
    skipSprite: bool = False
    skipHls: bool = False
    thumbnailSecond: float | None = None
    spriteIntervalSeconds: float | None = None
    hlsRenditions: list[str] | None = None
    hlsSegmentDuration: int = Field(default=6, ge=2, le=30)


def make_app() -> FastAPI:
    from .config import (
        load_cloudflare_config,
        load_sprite_config,
        load_whisper_config,
    )
    from .process import PipelineRequest, pipeline_result_to_dict, run_pipeline

    app = FastAPI(
        title="LMS Modal Video Pipeline",
        version="0.1.0",
        description="ffmpeg + faster-whisper on a Modal CPU container",
    )

    @app.get("/health")
    def health() -> dict[str, Any]:
        return {"status": "ok", "service": "lms-modal"}

    @app.post("/process")
    def process(req: ProcessRequest) -> dict[str, Any]:
        try:
            out = run_pipeline(
                PipelineRequest(
                    content_id=req.contentId,
                    source_key=req.sourceKey,
                    language=req.language,
                    skip_transcription=req.skipTranscription,
                    skip_thumbnails=req.skipThumbnails,
                    skip_sprite=req.skipSprite,
                    skip_hls=req.skipHls,
                    thumbnail_second=req.thumbnailSecond,
                    sprite_interval_seconds=req.spriteIntervalSeconds,
                    hls_renditions=req.hlsRenditions,
                    hls_segment_duration=req.hlsSegmentDuration,
                ),
                whisper_cfg=load_whisper_config(),
                sprite_cfg=load_sprite_config(),
                cf_cfg=load_cloudflare_config(),
            )
        except FileNotFoundError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from exc
        except Exception as exc:  # noqa: BLE001 — surface anything to the caller
            log.exception("pipeline failed")
            raise HTTPException(status_code=500, detail=str(exc)) from exc

        return pipeline_result_to_dict(out)

    return app


def serve_local() -> None:  # pragma: no cover — entry point
    import uvicorn

    logging.basicConfig(level=os.environ.get("LOG_LEVEL", "INFO"))
    uvicorn.run(make_app(), host="0.0.0.0", port=int(os.environ.get("PORT", "8000")))
