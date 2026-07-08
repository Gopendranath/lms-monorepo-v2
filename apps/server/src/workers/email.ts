import { createQueue, createWorker } from "@lms/queue";
import type { Job } from "@lms/queue";
import { logger } from "../lib/logger.js";

export type EmailJob = {
  to: string;
  subject: string;
  body: string;
};

export const emailQueue = createQueue<EmailJob>("email");

export const emailWorker = createWorker<EmailJob>(
  "email",
  async (job: Job<EmailJob>) => {
    logger.info(`processing email to ${job.data.to}`);
    await new Promise((r) => setTimeout(r, 500));
    logger.info(`email sent to ${job.data.to}`);
  },
);

emailWorker.on("completed", (job) => {
  logger.info(`worker email: job ${job.id} completed`);
});

emailWorker.on("failed", (job, err) => {
  logger.error(`worker email: job ${job?.id} failed: ${err.message}`);
});
