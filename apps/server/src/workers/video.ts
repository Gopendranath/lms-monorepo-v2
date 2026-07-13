import { createQueue, createWorker, UnrecoverableError } from "@lms/queue";
import type { Job } from "@lms/queue";
import { prisma } from "@lms/db";
import { ensureCdnObject, ensureCdnPrefix, objectExists } from "@lms/object";
import { logger } from "../lib/logger.js";
import { debugLog } from "../lib/debug-log.js";
import { notifyJobUpdate } from "../lib/job-events.js";
import {
  ModalConfigError,
  ModalDisabledError,
  processVideo,
} from "../lib/modal.js";

/**
 * Eagerly copy an R2 object key returned by Modal to the CDN bucket and
 * return the public CDN URL. The playlist URL stored in the DB points
 * directly at the CDN, so the Vidstack player fetches m3u8 + segments
 * without the storage proxy hop. The HLS segment URLs inside the master
 * m3u8 are relative, so once the whole tree is on the CDN they resolve
 * against the same public base URL.
 */
async function toCdnUrl(key: string | null): Promise<string | null> {
  if (!key) return null;
  const { publicUrl } = await ensureCdnObject(key);
  return publicUrl;
}

/**
 * Like ``toCdnUrl`` but for a whole HLS tree. Modal returns a single
 * ``master.m3u8`` key; the worker derives the prefix (everything before
 * ``/master.m3u8``) and bulk-replicates every variant + segment to the
 * CDN before resolving the public URL.
 */
async function toCdnPrefixUrl(
  masterKey: string | null,
): Promise<string | null> {
  if (!masterKey) return null;
  if (!masterKey.endsWith("/master.m3u8")) {
    return toCdnUrl(masterKey);
  }
  const prefix = masterKey.slice(0, -"/master.m3u8".length);
  const { publicUrlPrefix } = await ensureCdnPrefix(prefix);
  return `${publicUrlPrefix}master.m3u8`;
}

/**
 * Set ``job.progress`` and fan the new value out to any SSE client
 * watching this job. Used in place of bare ``job.updateProgress(N)``
 * throughout the worker so the progress stream reflects every state
 * change (pre-modal anchor, post-modal anchor, cf-queue mirrors, the
 * final 100). Awaitable errors from the emitter are swallowed — a
 * failed notify must never abort the pipeline.
 */
async function setProgress(job: Job<VideoJob>, value: number): Promise<void> {
  await job.updateProgress(value);
  if (!job.id) return;
  await notifyJobUpdate(String(job.id), "progress").catch((err) => {
    logger.warn(
      { err, jobId: job.id },
      "[video] failed to emit progress event",
    );
  });
}

export type VideoJob = {
  contentId: string;
  sourceUrl: string;
  sourceKey: string;
  outputFormat: "mp4" | "webm" | "hls";
  resolution: "720p" | "1080p" | "4k";
  userId: string;
  language?: string;
};

export type VideoJobResult = {
  contentId: string;
  playlistUrl: string;
  thumbnailUrl?: string;
  spriteUrl?: string;
  spriteVttUrl?: string;
  captionsUrl?: string;
  transcriptTextUrl?: string;
  durationMs: number;
  language?: string;
};

export const videoQueue = createQueue<VideoJob, VideoJobResult>("video");

export const videoWorker = createWorker<VideoJob, VideoJobResult>(
  "video",
  async (job: Job<VideoJob>) => {
    const { contentId, sourceKey, userId, language } = job.data;
    void debugLog(
      "worker",
      `START job=${job.id} content=${contentId} user=${userId} progress=${job.progress}`,
    );
    logger.info(
      `[video] processing started — content=${contentId} for user ${userId}`,
    );

    await setProgress(job, 5);
    void debugLog(
      "worker",
      `job=${job.id} content=${contentId} progress=5 (pre-modal anchor)`,
    );

    // Pre-flight: confirm the source object actually exists in R2 before
    // we spin up a Modal container. If the upload was interrupted
    // (browser closed, server crash mid-multipart) the R2 object is
    // simply missing and Modal will fail with NoSuchKey after ~1 s of
    // startup. Failing fast here also prevents BullMQ's exponential
    // backoff retry loop from hammering Modal with doomed requests —
    // UnrecoverableError marks the job permanently failed so the
    // admin can re-upload and call POST /admin/content/:id/retry-video.
    const sourceOk = await objectExists(sourceKey).catch((err) => {
      logger.error(
        { err, sourceKey },
        `[video] HEAD source failed for ${contentId}`,
      );
      throw new UnrecoverableError(
        `Could not verify source in R2: ${(err as Error).message}`,
      );
    });
    if (!sourceOk) {
      logger.error(
        { contentId, sourceKey },
        `[video] source missing in R2 — upload was never completed`,
      );
      throw new UnrecoverableError(
        `Source video missing in R2 (key=${sourceKey}). The original upload did not complete; re-upload the file and POST /admin/content/${contentId}/retry-video.`,
      );
    }
    void debugLog(
      "worker",
      `job=${job.id} content=${contentId} source HEAD ok key=${sourceKey}`,
    );

    // The Modal container pushes step-by-step progress events (5, 10,
    // 15, 25, 35, 60, 80, 88) to a Cloudflare Queue; the
    // ``cloudflare-queue-consumer`` worker reads them and mirrors the
    // value into ``job.progress``. We never race with that worker:
    // the (5, 90) window guard in the consumer prevents a late
    // in-flight message from dragging the value back down after this
    // handler writes 90.
    void debugLog(
      "worker",
      `job=${job.id} content=${contentId} modal call starting (5-30 min for 4K)`,
    );

    let result;
    try {
      result = await processVideo({ contentId, sourceKey, language });
      void debugLog(
        "worker",
        `job=${job.id} content=${contentId} modal call RETURNED keys=${Object.keys(result).join(",")}`,
      );
    } catch (err) {
      void debugLog(
        "worker",
        `job=${job.id} content=${contentId} modal call THREW ${(err as Error).name}: ${(err as Error).message}`,
      );
      if (err instanceof ModalDisabledError) {
        logger.warn(
          `[video] MODAL_DISABLED — skipping pipeline for content=${contentId}`,
        );
        await setProgress(job, 100);
        return {
          contentId,
          playlistUrl: job.data.sourceUrl,
          durationMs: 0,
        };
      }
      if (err instanceof ModalConfigError) {
        logger.error({ err: err.message }, "[video] modal not configured");
        throw err;
      }
      logger.error({ err }, `[video] modal pipeline failed for ${contentId}`);
      throw err;
    }

    void debugLog(
      "worker",
      `job=${job.id} content=${contentId} progress=90 (post-modal anchor)`,
    );

    await setProgress(job, 90);

    // Eagerly replicate the entire HLS tree to the CDN before resolving
    // the playlist URL. The master m3u8 references variants + segments
    // by relative path, so once the whole tree is on the CDN the player
    // resolves them against the same public base URL with no further
    // round-trips through the server.
    const playlistUrl = await toCdnPrefixUrl(result.playlistUrl);
    const thumbnailUrl = await toCdnUrl(result.thumbnailUrl);
    const spriteUrl = await toCdnUrl(result.spriteUrl);
    const spriteVttUrl = await toCdnUrl(result.spriteVttUrl);
    const captionsUrl = await toCdnUrl(result.captionsUrl);
    const transcriptTextUrl = await toCdnUrl(result.transcriptTextUrl);

    void debugLog(
      "worker",
      `job=${job.id} content=${contentId} upserting VideoContent playlist=${playlistUrl ? "yes" : "null"} thumbnail=${thumbnailUrl ? "yes" : "null"}`,
    );
    await prisma.videoContent.upsert({
      where: { contentId },
      create: {
        contentId,
        thumbnail: thumbnailUrl,
        thumbnailSize: result.thumbnailSize,
        playlist: playlistUrl,
        sprite: spriteUrl,
        spriteVtt: spriteVttUrl,
      },
      update: {
        thumbnail: thumbnailUrl ?? undefined,
        thumbnailSize: result.thumbnailSize ?? undefined,
        playlist: playlistUrl ?? undefined,
        sprite: spriteUrl ?? undefined,
        spriteVtt: spriteVttUrl ?? undefined,
      },
    });
    void debugLog(
      "worker",
      `job=${job.id} content=${contentId} VideoContent upserted`,
    );

    if (captionsUrl) {
      const language = result.language ?? "auto";
      void debugLog(
        "worker",
        `job=${job.id} content=${contentId} upserting Subtitle lang=${language}`,
      );
      await prisma.subtitle.upsert({
        where: { contentId_language: { contentId, language } },
        create: { contentId, language, url: captionsUrl },
        update: { url: captionsUrl },
      });
    }

    if (transcriptTextUrl) {
      const language = result.language ?? "auto";
      void debugLog(
        "worker",
        `job=${job.id} content=${contentId} upserting Transcription lang=${language}`,
      );
      await prisma.transcription.upsert({
        where: { contentId_language: { contentId, language } },
        create: { contentId, language, url: transcriptTextUrl },
        update: { url: transcriptTextUrl },
      });
    }

    await setProgress(job, 100);
    void debugLog(
      "worker",
      `job=${job.id} content=${contentId} progress=100 (done)`,
    );
    logger.info(`[video] processing done — content=${contentId}`);

    return {
      contentId,
      playlistUrl: playlistUrl ?? job.data.sourceUrl,
      thumbnailUrl: thumbnailUrl ?? undefined,
      spriteUrl: spriteUrl ?? undefined,
      spriteVttUrl: spriteVttUrl ?? undefined,
      captionsUrl: captionsUrl ?? undefined,
      transcriptTextUrl: transcriptTextUrl ?? undefined,
      language: result.language ?? undefined,
      durationMs: Math.round(result.durationSeconds * 1000),
    };
  },
  { concurrency: 10 },
);

videoWorker.on("completed", (job) => {
  logger.info(`[video] job ${job.id} completed`);
  if (job.id) {
    void notifyJobUpdate(String(job.id), "completed").catch((err) => {
      logger.warn(
        { err, jobId: job.id },
        "[video] failed to emit completed event",
      );
    });
  }
});

videoWorker.on("failed", (job, err) => {
  logger.error(`[video] job ${job?.id} failed: ${err.message}`);
  if (job?.id) {
    void notifyJobUpdate(String(job.id), "failed").catch((emitErr) => {
      logger.warn(
        { err: emitErr, jobId: job.id },
        "[video] failed to emit failed event",
      );
    });
  }
});

videoWorker.on("active", (job) => {
  logger.info(`[video] job ${job.id} active`);
  if (job.id) {
    void notifyJobUpdate(String(job.id), "progress").catch((err) => {
      logger.warn(
        { err, jobId: job.id },
        "[video] failed to emit active event",
      );
    });
  }
});
