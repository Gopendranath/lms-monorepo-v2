"""Cloudflare Queue producer for video progress events.

Posts one message per pipeline progress step to a Cloudflare Queue. The
LMS server's ``cloudflare-queue-consumer`` worker polls the same queue
every 1s and mirrors the value into the BullMQ job progress so the UI
shows motion during the (long) Modal call.

Each call is dispatched on a daemon thread so the pipeline never blocks
on the network. Failures are logged at WARNING and swallowed — a
transient blip never aborts the pipeline.
"""

from __future__ import annotations

import json
import logging
import threading

import httpx

log = logging.getLogger(__name__)

# Per-call timeout for the Cloudflare Queues HTTP API. The endpoint is
# usually <300ms; 3s is plenty of headroom for cold TLS and occasional
# GC pauses without making the fire-and-forget thread a resource leak.
_API_TIMEOUT_SECONDS = 3.0


def _send_url(account_id: str, queue_id: str) -> str:
    return f"https://api.cloudflare.com/client/v4/accounts/{account_id}/queues/{queue_id}/messages"


class CloudflareQueueReporter:
    """Best-effort writer of progress events to a Cloudflare Queue.

    The reporter is a no-op if any of ``account_id``, ``queue_id``,
    ``api_token`` is empty. The client is reused across all messages
    in one pipeline run to amortize TLS handshake cost.
    """

    def __init__(
        self,
        content_id: str,
        account_id: str | None = None,
        queue_id: str | None = None,
        api_token: str | None = None,
    ) -> None:
        self._content_id = content_id
        self._account_id = account_id or ""
        self._queue_id = queue_id or ""
        self._api_token = api_token or ""
        self._client: httpx.Client | None = None
        if not (self._account_id and self._queue_id and self._api_token):
            log.info(
                "[%s] cfqueue progress reporting DISABLED "
                "(CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_QUEUE_ID, or "
                "CLOUDFLARE_API_TOKEN unset)",
                content_id,
            )
            return
        try:
            self._client = httpx.Client(timeout=_API_TIMEOUT_SECONDS)
            log.info(
                "[%s] cfqueue progress reporting ENABLED (account=%s queue=%s)",
                content_id,
                self._account_id,
                self._queue_id,
            )
        except Exception as exc:  # noqa: BLE001
            log.warning(
                "[%s] cfqueue progress reporting DISABLED (client init failed: %s)",
                content_id,
                exc,
            )
            self._client = None

    @property
    def enabled(self) -> bool:
        return self._client is not None

    def set(self, percentage: int, message: str | None = None) -> None:
        if not self._client:
            return
        clamped = max(0, min(100, int(percentage)))
        # Fire-and-forget: spin a daemon thread so the pipeline never
        # blocks on the network round trip. Each thread is short-lived
        # (one HTTP call) and the GIL keeps the underlying socket I/O
        # cheap.
        threading.Thread(
            target=self._send,
            args=(clamped, message),
            daemon=True,
        ).start()

    def _send(self, percentage: int, message: str | None) -> None:
        client = self._client
        if client is None:
            return
        try:
            r = client.post(
                _send_url(self._account_id, self._queue_id),
                headers={
                    "Authorization": f"Bearer {self._api_token}",
                    "Content-Type": "application/json",
                },
                json={
                    "body": {
                        "content_type": "json",
                        "body": {
                            "contentId": self._content_id,
                            "progress": percentage,
                            "message": message or "",
                        },
                    }
                },
            )
            if r.status_code >= 400:
                log.warning(
                    "[%s] cfqueue.set %s -> %s %s",
                    self._content_id,
                    percentage,
                    r.status_code,
                    r.text[:200] if r.text else "",
                )
            else:
                log.debug(
                    "[%s] cfqueue.set %s -> ok",
                    self._content_id,
                    percentage,
                )
        except Exception as exc:  # noqa: BLE001
            log.warning(
                "[%s] cfqueue.set %s FAILED: %s",
                self._content_id,
                percentage,
                exc,
            )

    def close(self) -> None:
        if self._client is not None:
            try:
                self._client.close()
            except Exception:  # noqa: BLE001
                pass
            self._client = None
