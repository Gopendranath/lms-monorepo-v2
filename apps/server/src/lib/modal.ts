import { env } from "../config/env.js";
import { logger } from "./logger.js";

/**
 * Payload sent to the Modal video pipeline. Mirrors the FastAPI Pydantic
 * schema in `apps/modal/src/lms_modal/api.py` — keep in sync.
 */
export type ModalProcessRequest = {
  contentId: string;
  sourceKey: string;
  language?: string;
  skipTranscription?: boolean;
  skipThumbnails?: boolean;
  skipSprite?: boolean;
  skipHls?: boolean;
  thumbnailSecond?: number;
  spriteIntervalSeconds?: number;
  hlsRenditions?: string[];
  hlsSegmentDuration?: number;
};

/**
 * Response from the Modal pipeline. Every URL field holds a raw R2
 * object key (e.g. ``videos/playlist/abc/master.m3u8``) — not a public
 * URL. The worker wraps each key in a server-side storage URL so reads
 * flow through the CDN lazy-fill route. ``null`` for any field means
 * that artifact was skipped (e.g. a video with no audio stream has
 * no transcript).
 */
export type ModalProcessResponse = {
  contentId: string;
  durationSeconds: number;
  width: number;
  height: number;
  thumbnailUrl: string | null;
  thumbnailSize: number | null;
  /** 10x10 hover-preview sprite sheet (jpg) + companion WebVTT (spriteVttUrl)
   *  — together they enable scrub-bar thumbnails on hover in the player. */
  spriteUrl: string | null;
  spriteVttUrl: string | null;
  /** Timed captions (vtt) for the player caption toggle. */
  captionsUrl: string | null;
  /** Full plain-text transcript (txt) — what the user copies out. */
  transcriptTextUrl: string | null;
  /** HLS master playlist (.m3u8) — the player fetches this to start streaming.
   *  Variants (480p/720p/1080p/4K) and segments live under the same R2
   *  prefix in ``resolutions/<r>/`` and ``audio/``; the master references
   *  them with relative paths. */
  playlistUrl: string | null;
  language: string | null;
};

export class ModalDisabledError extends Error {
  constructor() {
    super("Modal video pipeline is disabled (MODAL_DISABLED=1)");
    this.name = "ModalDisabledError";
  }
}

export class ModalConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ModalConfigError";
  }
}

export class ModalCallError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: string,
  ) {
    super(message);
    this.name = "ModalCallError";
  }
}

function endpoint(): string {
  if (env.MODAL_DISABLED) throw new ModalDisabledError();
  if (!env.MODAL_URL) {
    throw new ModalConfigError(
      "MODAL_URL is not configured. Set it to the deployed Modal app URL (e.g. https://<app>-<hash>.modal.run) or set MODAL_DISABLED=1 to bypass the pipeline.",
    );
  }
  return `${env.MODAL_URL}/process`;
}

function headers(): Record<string, string> {
  const h: Record<string, string> = { "content-type": "application/json" };
  if (env.MODAL_API_KEY) h["authorization"] = `Bearer ${env.MODAL_API_KEY}`;
  return h;
}

/**
 * Triggers the Modal video pipeline for a single content. Synchronous: the
 * call blocks until the pipeline finishes (typical 2-10 minutes for a
 * 30-min 1080p video, longer for 4K).
 *
 * Throws ``ModalDisabledError`` when MODAL_DISABLED=1 — callers should treat
 * that as a no-op rather than a failure. Throws ``ModalCallError`` for any
 * non-2xx response so BullMQ can retry.
 */
export async function processVideo(
  req: ModalProcessRequest,
): Promise<ModalProcessResponse> {
  const url = endpoint();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.MODAL_TIMEOUT_MS);
  try {
    logger.info(
      { contentId: req.contentId, sourceKey: req.sourceKey },
      "[modal] dispatching video pipeline",
    );
    const res = await fetch(url, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify(req),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = await res.text().catch(() => undefined);
      throw new ModalCallError(
        `Modal pipeline failed: ${res.status} ${res.statusText}`,
        res.status,
        body,
      );
    }
    const data = (await res.json()) as ModalProcessResponse;
    logger.info(
      {
        contentId: req.contentId,
        durationSeconds: data.durationSeconds,
        language: data.language,
        hasThumbnail: Boolean(data.thumbnailUrl),
        hasCaptions: Boolean(data.captionsUrl),
      },
      "[modal] pipeline completed",
    );
    return data;
  } finally {
    clearTimeout(timeout);
  }
}
