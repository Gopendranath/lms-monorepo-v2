import { createQueue, createWorker } from "@lms/queue";
import type { Job } from "@lms/queue";
import { logger } from "../lib/logger.js";

export type VideoJob = {
  contentId: string;
  sourceUrl: string;
  outputFormat: "mp4" | "webm" | "hls";
  resolution: "720p" | "1080p" | "4k";
  userId: string;
};

export type VideoJobResult = {
  contentId: string;
  playlistUrl: string;
  thumbnailUrl?: string;
  durationMs: number;
};

export const videoQueue = createQueue<VideoJob, VideoJobResult>("video");

export const videoWorker = createWorker<VideoJob, VideoJobResult>(
  "video",
  async (job: Job<VideoJob>) => {
    const { contentId, outputFormat, resolution, userId, sourceUrl } = job.data;
    logger.info(
      `[video] processing started — content=${contentId} ${resolution} ${outputFormat} for user ${userId}`,
    );

    // Fake transcoding/processing pipeline. Simulates 5–15 seconds of work.
    const base = 5000;
    const extra = Math.floor(Math.random() * 10001); // 0–10000 ms
    const duration = base + extra;
    const steps = 5;
    for (let i = 1; i <= steps; i++) {
      await new Promise((r) => setTimeout(r, duration / steps));
      await job.updateProgress(Math.round((i / steps) * 100));
    }

    const result: VideoJobResult = {
      contentId,
      playlistUrl: sourceUrl, // in real life: derived HLS playlist URL
      durationMs: duration,
    };

    logger.info(
      `[video] processing done — content=${contentId} in ${duration}ms (job ${job.id})`,
    );
    return result;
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
