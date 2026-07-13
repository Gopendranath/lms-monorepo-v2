import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { debugLog } from "../lib/debug-log.js";
import { notifyJobUpdate } from "../lib/job-events.js";
import { redis } from "@lms/redis";
import { videoQueue } from "./video.js";

/**
 * Consumer for the ``video-progress`` Cloudflare Queue. The Modal
 * pipeline writes one message per progress step (5 → 10 → 15 → 25 → 35
 * → 60 → 80 → 88) to the queue; this worker pulls them every
 * ``POLL_INTERVAL_MS``, looks up the corresponding BullMQ job by
 * ``contentId``, mirrors the value into ``job.progress`` (applying the
 * same (5, 90) window guard as the worker), then acks the messages.
 *
 * The consumer is a long-running loop started once at server boot and
 * stopped on ``SIGTERM``/``SIGINT``. It is a no-op when any of the
 * three ``CLOUDFLARE_*`` env vars is missing — the worker still
 * anchors 5/90/100 around the Modal call, so the UI is functional
 * (it just shows 5 % for the entire Modal run).
 */

const POLL_INTERVAL_MS = 5_000;
const BATCH_SIZE = 10;
const VISIBILITY_TIMEOUT_MS = 30_000;
const JOBID_KEY_PREFIX = "video:jobid:";

type CloudflareQueueMessage = {
  id: string;
  body: unknown;
  timestamp_ms?: number;
  attempts?: number;
  lease_id?: string;
  metadata?: { "CF-Content-Type"?: string } & Record<string, unknown>;
};

type CloudflarePullResponse = {
  success: boolean;
  result?: {
    messages?: CloudflareQueueMessage[];
  };
  errors?: Array<{ message: string }>;
};

/**
 * Parse the raw ``body`` field of a pull response. The pull API
 * always serialises ``body`` as a JSON string in its HTTP response,
 * regardless of the producer's ``content_type``:
 *   - ``text``  → body is the raw UTF-8 string the producer sent
 *   - ``json``  → body is a JSON-encoded string the producer sent
 *   - ``bytes`` → body is a base64 string of the raw bytes
 * We normalise all three into a JS object. Strings are ``JSON.parse``d
 * first; a parse failure falls back to base64 → utf8 → ``JSON.parse``
 * for producers that may still be on the legacy base64 path.
 */
function parseBody(raw: unknown): unknown {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "object") return raw;
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (text.length === 0) return null;
  try {
    return JSON.parse(text);
  } catch {
    try {
      const decoded = Buffer.from(text, "base64").toString("utf8");
      return JSON.parse(decoded);
    } catch {
      return null;
    }
  }
}

type ProgressPayload = {
  contentId: string;
  progress: number;
  message?: string;
};

function queueEnabled(): boolean {
  return Boolean(
    env.CLOUDFLARE_ACCOUNT_ID &&
    env.CLOUDFLARE_QUEUE_ID &&
    env.CLOUDFLARE_API_TOKEN,
  );
}

function pullUrl(): string {
  return `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/queues/${env.CLOUDFLARE_QUEUE_ID}/messages/pull`;
}

function ackUrl(): string {
  return `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/queues/${env.CLOUDFLARE_QUEUE_ID}/messages/ack`;
}

function authHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
    "Content-Type": "application/json",
  };
}

function decodePayload(msg: CloudflareQueueMessage): ProgressPayload | null {
  const outer = parseBody(msg.body) as {
    content_type?: string;
    body?: unknown;
  } | null;
  if (!outer || typeof outer !== "object") {
    return null;
  }
  // The producer wraps the payload in the Cloudflare HTTP API
  // envelope ``{content_type, body}``. The inner ``body`` is the
  // actual progress message we care about. If the envelope is absent
  // (legacy or direct producers), fall back to treating the parsed
  // object as the payload itself.
  const data = (
    outer.body && typeof outer.body === "object" && !Array.isArray(outer.body)
      ? (outer.body as Partial<ProgressPayload>)
      : (outer as unknown as Partial<ProgressPayload>)
  ) as Partial<ProgressPayload>;
  if (
    typeof data.contentId !== "string" ||
    data.contentId.length === 0 ||
    typeof data.progress !== "number" ||
    !Number.isFinite(data.progress)
  ) {
    return null;
  }
  return {
    contentId: data.contentId,
    progress: Math.max(0, Math.min(100, Math.trunc(data.progress))),
    message: typeof data.message === "string" ? data.message : undefined,
  };
}

async function applyProgress(payload: ProgressPayload): Promise<void> {
  const { contentId, progress, message } = payload;
  void debugLog(
    "cfqueue",
    `content=${contentId} progress=${progress} message=${message ?? ""}`,
  );
  const jobId = await redis.get(`${JOBID_KEY_PREFIX}${contentId}`);
  if (!jobId) {
    void debugLog(
      "cfqueue",
      `content=${contentId} SKIP no jobId in redis (job may not exist or TTL expired)`,
    );
    return;
  }
  const job = await videoQueue.getJob(jobId);
  if (!job) {
    void debugLog(
      "cfqueue",
      `content=${contentId} SKIP jobId=${jobId} not in queue`,
    );
    return;
  }
  const current =
    typeof job.progress === "number" ? (job.progress as number) : 0;
  // Same window guard as the worker: 5 = pre-modal anchor, 90 =
  // post-modal anchor. A late in-flight message outside the window
  // must never drag the value back down.
  if (progress <= 5 || progress >= 90) {
    void debugLog(
      "cfqueue",
      `content=${contentId} SKIP value=${progress} (outside 5..90 window)`,
    );
    return;
  }
  if (current >= 90) {
    void debugLog(
      "cfqueue",
      `content=${contentId} SKIP job.progress=${current} already >= 90`,
    );
    return;
  }
  if (progress <= current) {
    void debugLog(
      "cfqueue",
      `content=${contentId} SKIP polled=${progress} <= current=${current}`,
    );
    return;
  }
  await job.updateProgress(progress);
  if (job.id) {
    await notifyJobUpdate(String(job.id), "progress").catch((err) => {
      logger.warn(
        { err, jobId: job.id, contentId },
        "[cfqueue] failed to emit progress event",
      );
    });
  }
  void debugLog(
    "cfqueue",
    `content=${contentId} MIRROR ${current} -> ${progress}`,
  );
}

async function tick(): Promise<void> {
  let res: Response;
  try {
    res = await fetch(pullUrl(), {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        batch_size: BATCH_SIZE,
        visibility_timeout_ms: VISIBILITY_TIMEOUT_MS,
      }),
    });
  } catch (err) {
    logger.debug(
      { err: (err as Error).message },
      "[cfqueue] pull fetch threw (will retry next tick)",
    );
    return;
  }
  if (!res.ok) {
    let body = "";
    try {
      body = (await res.text()).slice(0, 500);
    } catch {
      // ignore body read errors
    }
    logger.warn(
      { status: res.status, statusText: res.statusText, body },
      "[cfqueue] pull non-2xx (will retry next tick)",
    );
    void debugLog(
      "cfqueue",
      `pull NON-2XX status=${res.status} body=${body.slice(0, 300)}`,
    );
    return;
  }
  const data = (await res.json()) as CloudflarePullResponse;
  const messages = data.result?.messages ?? [];
  if (messages.length === 0) {
    void debugLog("cfqueue", "pull got 0 messages");
    return;
  }
  void debugLog(
    "cfqueue",
    `pull got ${messages.length} message(s); sample bodyType=${typeof messages[0]?.body} bodyPreview=${JSON.stringify(messages[0]?.body).slice(0, 160)}`,
  );
  for (const msg of messages) {
    const payload = decodePayload(msg);
    if (!payload) {
      logger.warn(
        { msgId: msg.id, raw: JSON.stringify(msg.body).slice(0, 200) },
        "[cfqueue] message had unparseable payload; acking and dropping",
      );
      void debugLog(
        "cfqueue",
        `UNPARSEABLE msgId=${msg.id} bodyType=${typeof msg.body} raw=${JSON.stringify(msg.body).slice(0, 200)}`,
      );
      continue;
    }
    try {
      await applyProgress(payload);
    } catch (err) {
      // Don't ack on failure — let the message re-deliver after the
      // visibility timeout so a transient redis/BullMQ blip is
      // recovered automatically.
      logger.error(
        { err: (err as Error).message, contentId: payload.contentId },
        "[cfqueue] applyProgress failed; leaving message un-acked for redelivery",
      );
    }
  }
  const ackIds = messages.map((m) => m.id);
  try {
    const ackRes = await fetch(ackUrl(), {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ ids: ackIds }),
    });
    if (!ackRes.ok) {
      logger.debug(
        { status: ackRes.status, ids: ackIds },
        "[cfqueue] ack non-2xx",
      );
    }
  } catch (err) {
    logger.debug(
      { err: (err as Error).message, ids: ackIds },
      "[cfqueue] ack fetch threw",
    );
  }
}

export function startCloudflareQueueConsumer(): () => void {
  if (!queueEnabled()) {
    logger.warn(
      "[cfqueue] consumer DISABLED — set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_QUEUE_ID, CLOUDFLARE_API_TOKEN to enable",
    );
    void debugLog(
      "cfqueue",
      "consumer DISABLED — CLOUDFLARE_* env vars missing",
    );
    return () => undefined;
  }
  logger.info(
    {
      accountId: env.CLOUDFLARE_ACCOUNT_ID,
      queueId: env.CLOUDFLARE_QUEUE_ID,
      pollMs: POLL_INTERVAL_MS,
    },
    "[cfqueue] consumer STARTED",
  );
  void debugLog(
    "cfqueue",
    `consumer STARTED account=${env.CLOUDFLARE_ACCOUNT_ID} queue=${env.CLOUDFLARE_QUEUE_ID} pollMs=${POLL_INTERVAL_MS}`,
  );
  let stopped = false;
  const handle = setInterval(() => {
    if (stopped) return;
    void tick();
  }, POLL_INTERVAL_MS);
  return () => {
    stopped = true;
    clearInterval(handle);
    logger.info("[cfqueue] consumer STOPPED");
    void debugLog("cfqueue", "consumer STOPPED");
  };
}
