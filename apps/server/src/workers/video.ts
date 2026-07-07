import { createQueue, createWorker } from "@lms/queue";
import type { Job } from "@lms/queue";
import { logger } from "../lib/logger.js";

export type VideoJob = {
  sourceUrl: string;
  outputFormat: "mp4" | "webm" | "hls";
  resolution: "720p" | "1080p" | "4k";
  userId: string;
};

export const videoQueue = createQueue<VideoJob>("video");

export const videoWorker = createWorker<VideoJob>(
  "video",
  async (job: Job<VideoJob>) => {
    const { outputFormat, resolution, userId } = job.data;
    logger.info(
      `[video] processing started — ${resolution} ${outputFormat} for user ${userId}`,
    );

    const duration =
      resolution === "4k" ? 8000 : resolution === "1080p" ? 4000 : 2000;
    await new Promise((r) => setTimeout(r, duration));

    logger.info(`[video] processing done — ${job.id}`);
  },
  { concurrency: 5 },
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
