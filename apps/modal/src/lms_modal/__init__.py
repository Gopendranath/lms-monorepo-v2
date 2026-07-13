"""lms_modal — remote video processing pipeline on Modal.

Public surface:
- ``app``: the ``modal.App`` exported for ``modal deploy``.
- ``process_video`` (Modal function): end-to-end pipeline entry point.
- ``serve_local`` (script): runs the FastAPI app via uvicorn for local dev.

Everything else is implementation detail.
"""

from __future__ import annotations

__version__ = "0.1.0"
