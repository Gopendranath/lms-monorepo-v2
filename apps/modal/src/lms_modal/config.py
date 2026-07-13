"""Environment configuration.

Reads ``.env`` once at import (local dev). On Modal, secrets are injected as
environment variables by the runtime; we never read ``.env`` in that case.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from .sprites import SpriteConfig

try:
    from dotenv import load_dotenv

    _env_path = Path(__file__).resolve().parents[2] / ".env"
    if _env_path.exists():
        load_dotenv(_env_path)
except ImportError:  # pragma: no cover — dotenv is in requirements
    pass


def _env(name: str, default: str | None = None, *, required: bool = False) -> str:
    value = os.environ.get(name, default)
    if required and not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value or ""


def _env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or raw == "":
        return default
    try:
        return int(raw)
    except ValueError as exc:
        raise RuntimeError(f"Env {name} must be int, got {raw!r}") from exc


def _env_float(name: str, default: float | None) -> float | None:
    raw = os.environ.get(name)
    if raw is None or raw == "":
        return default
    try:
        return float(raw)
    except ValueError as exc:
        raise RuntimeError(f"Env {name} must be float, got {raw!r}") from exc


@dataclass(frozen=True)
class R2Config:
    account_id: str
    access_key_id: str
    secret_access_key: str
    s3_endpoint: str
    bucket: str

    @property
    def region(self) -> str:
        return "auto"


@dataclass(frozen=True)
class WhisperConfig:
    model: str
    device: str
    compute_type: str


@dataclass(frozen=True)
class CloudflareConfig:
    """Settings for the Cloudflare Queue that carries video progress
    events from the Modal container to the LMS server.

    The Modal container POSTs to
    ``https://api.cloudflare.com/client/v4/accounts/{account_id}/queues/{queue_id}/messages``
    with ``Authorization: Bearer {api_token}`` at each pipeline step
    (5, 10, 15, 25, 35, 60, 80, 88). The server's
    ``cloudflare-queue-consumer`` worker polls the same queue every 1s
    and mirrors the value into the BullMQ job progress so the UI shows
    motion during the (long) Modal call.

    All three fields default to empty strings, in which case the
    reporter is a no-op and the pipeline still completes normally —
    the UI just sits on 5 % for the whole Modal run. On Modal,
    populate via a Secret named ``lms-cf-queue``:

        modal secret create lms-cf-queue \\
          CLOUDFLARE_ACCOUNT_ID=<32-char hex> \\
          CLOUDFLARE_QUEUE_ID=<queue id> \\
          CLOUDFLARE_API_TOKEN=<token with queues:edit scope>
    """

    account_id: str
    queue_id: str
    api_token: str


def load_r2_config() -> R2Config:
    account_id = _env("R2_ACCOUNT_ID")
    endpoint = _env("R2_S3_CLIENT_URL") or (
        f"https://{account_id}.r2.cloudflarestorage.com" if account_id else ""
    )
    return R2Config(
        account_id=account_id,
        access_key_id=_env("R2_ACCESS_KEY_ID", required=True),
        secret_access_key=_env("R2_SECRET_ACCESS_KEY", required=True),
        s3_endpoint=endpoint,
        bucket=_env("R2_BUCKET", required=True),
    )


def load_whisper_config() -> WhisperConfig:
    return WhisperConfig(
        model=_env("WHISPER_MODEL", "medium"),
        device=_env("WHISPER_DEVICE", "auto"),
        compute_type=_env("WHISPER_COMPUTE_TYPE", "int8"),
    )


def load_sprite_config() -> SpriteConfig:
    return SpriteConfig(
        cols=_env_int("SPRITE_COLS", 10),
        rows=_env_int("SPRITE_ROWS", 10),
        thumb_width=_env_int("SPRITE_THUMB_WIDTH", 160),
        thumb_height=_env_int("SPRITE_THUMB_HEIGHT", 90),
        interval_seconds=_env_float("SPRITE_INTERVAL_SECONDS", None),
    )


def load_cloudflare_config() -> CloudflareConfig:
    return CloudflareConfig(
        account_id=_env("CLOUDFLARE_ACCOUNT_ID", ""),
        queue_id=_env("CLOUDFLARE_QUEUE_ID", ""),
        api_token=_env("CLOUDFLARE_API_TOKEN", ""),
    )
