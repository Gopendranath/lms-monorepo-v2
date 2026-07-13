"""Cross-process progress reporter for the Modal pipeline.

A thin wrapper around :class:`~.cf_queue.CloudflareQueueReporter` that adds
a context-manager interface and one log line. All writes are fire-and-forget
— a transient blip never aborts the pipeline. See ``cf_queue.py`` for the
queue protocol and ``apps/server/src/workers/cloudflare-queue-consumer.ts``
for the server-side consumer.
"""

from __future__ import annotations

import logging

from .cf_queue import CloudflareQueueReporter

log = logging.getLogger(__name__)


class ProgressReporter:
    """Progress writer. Fans every :meth:`set` out to the Cloudflare Queue
    reporter when enabled. Use as a context manager to ensure the HTTP
    client is closed when the pipeline finishes::

        with ProgressReporter(
            content_id,
            account_id=cfg.account_id,
            queue_id=cfg.queue_id,
            api_token=cfg.api_token,
        ) as progress:
            progress.set(5)
            ...
            progress.set(88)
    """

    def __init__(
        self,
        content_id: str,
        account_id: str | None = None,
        queue_id: str | None = None,
        api_token: str | None = None,
    ) -> None:
        self._content_id = content_id
        self._cf = CloudflareQueueReporter(content_id, account_id, queue_id, api_token)
        log.info(
            "[%s] progress reporter: cfqueue=%s",
            content_id,
            "on" if self._cf.enabled else "off",
        )

    @property
    def enabled(self) -> bool:
        return self._cf.enabled

    def set(self, percentage: int, message: str | None = None) -> None:
        line = f"[{self._content_id}] step {percentage}% {message or ''}".rstrip()
        log.info(line)
        # ``print`` writes to stdout, which Modal streams back to the local
        # terminal under ``modal serve``. ``logging`` handlers can be reset
        # across container restarts, so this is the reliable channel.
        print(line, flush=True)
        if self._cf.enabled:
            self._cf.set(percentage, message)

    def close(self) -> None:
        self._cf.close()

    def __enter__(self) -> ProgressReporter:
        return self

    def __exit__(self, exc_type, exc_val, exc_tb) -> None:
        self.close()
