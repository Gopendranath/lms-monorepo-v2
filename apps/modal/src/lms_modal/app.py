"""Modal app entry point.

Run::

    uv run modal deploy src/lms_modal/app.py     # production
    uv run modal serve  src/lms_modal/app.py     # local dev (hot-reload)

The deployed app exposes a FastAPI surface (``/health``, ``/process``) that
the LMS server hits with a POST. R2 credentials must be present in a Modal
Secret named ``r2`` (see README for ``modal secret create`` instructions).
"""

from __future__ import annotations

import logging
import sys

import modal
from fastapi import FastAPI

from .api import make_app

# Configure root logger at module load. Modal streams container stdout/stderr
# back to the local terminal during ``modal serve`` / ``modal run``; Python's
# default ``logging`` ships with no handlers, so ``log.info()`` would be
# silently dropped without this. We only attach the handler when the root
# logger has none (idempotent across hot-reloads).
_root = logging.getLogger()
if not _root.handlers:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
        stream=sys.stdout,
        force=True,
    )

log = logging.getLogger(__name__)

# Image: ffmpeg for thumbnails + sprite, plus our pip deps for whisper + boto3.
# We split pip install from the main package install to keep the image cache
# stable when only the source code changes.
_image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("ffmpeg")
    .pip_install(
        "boto3>=1.35",
        "botocore>=1.35",
        "faster-whisper>=1.0",
        "Pillow>=10.4",
        "fastapi>=0.115",
        "pydantic>=2.8",
        "python-dotenv>=1.0",
        "httpx>=0.27",
        "uvicorn>=0.30",
    )
    .add_local_python_source("lms_modal")
)

app = modal.App("lms-video-pipeline", image=_image)

# Optional: name of a Modal Secret that holds the R2 credentials. Operators
# can override this by setting ``MODAL_R2_SECRET``. When unset we fall back
# to environment variables on the function — which is enough for local dev
# via ``modal serve``.
_R2_SECRET_NAME = "r2"


# Progress reporting is opt-in and uses a Cloudflare Queue as the
# single side-channel so the LMS server can mirror the pipeline's
# step-by-step percentage into the BullMQ job progress (and therefore
# the UI's progress bar) during the (long) Modal call. The reporter
# is a silent no-op when the secret is absent — the pipeline itself
# still completes normally, the UI just sits on 5 % for the whole
# Modal call.
#
# To enable, create the ``lms-cf-queue`` Modal secret and redeploy:
#
#     modal secret create lms-cf-queue \
#       CLOUDFLARE_ACCOUNT_ID=<32-char hex> \
#       CLOUDFLARE_QUEUE_ID=<queue id> \
#       CLOUDFLARE_API_TOKEN=<token with Account: Queues: Edit>
#
# See ``config.load_cloudflare_config`` for the exact behaviour.
def _resolve_optional_secret(name: str) -> modal.Secret | None:
    """Look up a Modal Secret by name, but don't fail the deploy if it's
    missing. We use this for progress reporting — the pipeline is useful
    without it (it just sits on 5 % in the UI), so an absent secret should
    warn loudly, not block the deploy."""
    try:
        return modal.Secret.from_name(name)
    except Exception as exc:  # noqa: BLE001 — SDK raises modal.exception.NotFoundError but we keep this loose
        log.warning(
            "optional Modal secret %r not found (%s); the corresponding feature will be DISABLED. "
            "Create it with `modal secret create %s ...` and redeploy to enable.",
            name,
            exc,
            name,
        )
        return None


_secrets: list[modal.Secret] = [modal.Secret.from_name(_R2_SECRET_NAME)]
_cfqueue_secret = _resolve_optional_secret("lms-cf-queue")
if _cfqueue_secret is not None:
    _secrets.append(_cfqueue_secret)


@app.function(
    # CPU profile: HLS ladder is the bottleneck, not Whisper. Whisper still
    # runs on CPU with the `medium` model in `int8` (faster-whisper +
    # CTranslate2) at ~2-5x realtime on a 16-core container.
    cpu=16,
    memory=32768,
    timeout=60 * 60 * 6,  # 6h ceiling — 4K transcode + whisper can be long
    secrets=_secrets,
    # Cap parallel containers per account to control cost. Bump when traffic
    # demands; each container can be ~$0.20-0.40/hr at this profile.
    max_containers=10,
)
@modal.asgi_app()
def fastapi_app() -> FastAPI:
    """Deployed entry point. The Modal gateway fronts this with HTTPS and
    auto-scales containers based on request load. Whisper is loaded lazily
    on the first request that needs it; the model is then cached for the
    lifetime of the container."""
    return make_app()


@app.local_entrypoint()
def main() -> None:  # pragma: no cover — CLI glue
    """Allow ``modal run src/lms_modal/app.py`` to sanity-check the image build."""
    print("lms-video-pipeline: deploy with `modal deploy src/lms_modal/app.py`")
