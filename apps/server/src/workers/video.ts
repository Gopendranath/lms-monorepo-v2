import { createQueue, createWorker } from "@lms/queue";
import type { Job } from "@lms/queue";
import { prisma } from "@lms/db";
import { logger } from "../lib/logger.js";
import { debugLog } from "../lib/debug-log.js";
import { mediaUrlFor } from "../lib/media-url.js";
import {
  ModalConfigError,
  ModalDisabledError,
  processVideo,
} from "../lib/modal.js";

/**
 * Convert an R2 object key returned by Modal into the server's storage
 * proxy URL. Every read then flows through ``GET /api/v1/storage/*``
 * which performs the CDN lazy-fill (``ensureCdnObject``) and 302-redirects
 * to the CDN URL. The Modal pipeline never builds public URLs — it just
 * hands back the raw R2 keys it uploaded.
 */
function toStorageUrl(key: string | null): string | null {
  return mediaUrlFor(key);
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

    await job.updateProgress(5);
    void debugLog(
      "worker",
      `job=${job.id} content=${contentId} progress=5 (pre-modal anchor)`,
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
        await job.updateProgress(100);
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

    await job.updateProgress(90);

    const playlistUrl = toStorageUrl(result.playlistUrl);
    const thumbnailUrl = toStorageUrl(result.thumbnailUrl);
    const spriteUrl = toStorageUrl(result.spriteUrl);
    const spriteVttUrl = toStorageUrl(result.spriteVttUrl);
    const captionsUrl = toStorageUrl(result.captionsUrl);
    const transcriptTextUrl = toStorageUrl(result.transcriptTextUrl);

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

    await job.updateProgress(100);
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
});

videoWorker.on("failed", (job, err) => {
  logger.error(`[video] job ${job?.id} failed: ${err.message}`);
});

videoWorker.on("active", (job) => {
  logger.info(`[video] job ${job.id} active`);
});
