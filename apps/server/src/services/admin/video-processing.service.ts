import { redis } from "@lms/redis";
import { objectExists, keyFromUrl } from "@lms/object";
import { prisma } from "@lms/db";
import type { VideoJob, VideoJobResult } from "../../workers/video.js";
import { videoQueue } from "../../workers/video.js";
import type { VideoProcessingStatusDto } from "@lms/types";
import { debugLog } from "../../lib/debug-log.js";
import { logger } from "../../lib/logger.js";
import { NotFoundError, ValidationError } from "../../lib/errors.js";

/**
 * Redis key under which we store the BullMQ jobId for a given contentId.
 * TTL is long enough to outlast the worst-case pipeline (4K transcode +
 * whisper can take ~60 min). Once the job leaves BullMQ (after `removeOnComplete`
 * ages it out), the client poll will see ``status="missing"`` and we treat
 * the row as the source of truth (already-completed jobs have the URLs
 * persisted on ``VideoContent``).
 */
const JOBID_KEY_PREFIX = "video:jobid:";
const JOBID_TTL_SECONDS = 7 * 24 * 60 * 60;

/** All states BullMQ can report. We collapse them to the public set. */
type BullState =
  | "completed"
  | "failed"
  | "active"
  | "waiting"
  | "delayed"
  | "paused"
  | "waiting-children"
  | "unknown"
  | string;

export async function enqueueVideoJob(job: VideoJob): Promise<string> {
  const bullJob = await videoQueue.add(`process:${job.contentId}`, job, {
    removeOnComplete: { age: 60 * 60, count: 1000 },
    removeOnFail: { age: 24 * 60 * 60, count: 1000 },
    attempts: 2,
    backoff: { type: "exponential", delay: 30_000 },
  });
  if (!bullJob.id) {
    throw new Error("BullMQ returned no job id for video enqueue");
  }
  await redis.set(
    `${JOBID_KEY_PREFIX}${job.contentId}`,
    bullJob.id,
    "EX",
    JOBID_TTL_SECONDS,
  );
  return bullJob.id;
}

/**
 * Read the current processing state for a content. Returns
 * ``status="missing"`` when we have no record of an enqueued job
 * (never enqueued, or the Redis key expired).
 */
export async function getVideoProcessingStatus(
  contentId: string,
): Promise<VideoProcessingStatusDto> {
  const jobId = await redis.get(`${JOBID_KEY_PREFIX}${contentId}`);
  void debugLog("status", `content=${contentId} jobId=${jobId ?? "null"}`);
  if (!jobId) {
    return { status: "missing", progress: 0, error: null, result: null };
  }
  const job = await videoQueue.getJob(jobId);
  if (!job) {
    void debugLog(
      "status",
      `content=${contentId} jobId=${jobId} job=missing-in-queue`,
    );
    return { status: "missing", progress: 0, error: null, result: null };
  }
  return buildJobStatus(job);
}

/**
 * Build the public status DTO for a BullMQ job. Centralised so the
 * HTTP polling endpoint, the SSE handler, and the worker-side
 * ``emitJobEvent`` calls all collapse a BullMQ job to the same shape.
 */
export async function buildJobStatus(
  job: NonNullable<Awaited<ReturnType<typeof videoQueue.getJob>>>,
): Promise<VideoProcessingStatusDto> {
  const state = (await job.getState()) as BullState;
  const progress = typeof job.progress === "number" ? job.progress : 0;
  void debugLog(
    "status",
    `jobId=${job.id} state=${state} progress=${progress}`,
  );
  if (state === "completed") {
    return {
      status: "completed",
      progress: 100,
      error: null,
      result: (job.returnvalue as VideoJobResult | undefined) ?? null,
    };
  }
  if (state === "failed") {
    return {
      status: "failed",
      progress,
      error: job.failedReason ?? "Pipeline failed",
      result: null,
    };
  }
  if (state === "active") {
    return { status: "active", progress, error: null, result: null };
  }
  if (
    state === "waiting" ||
    state === "delayed" ||
    state === "paused" ||
    state === "waiting-children"
  ) {
    return { status: "queued", progress, error: null, result: null };
  }
  return { status: "missing", progress: 0, error: null, result: null };
}

/**
 * Re-enqueue the video processing job for a content row. Used when a
 * previous job failed permanently (e.g. the source upload was
 * interrupted so R2 has no object, or Modal returned a fatal error).
 *
 * The function:
 *  1. Loads the content + its VideoContent row.
 *  2. Derives the R2 object key from the stored ``source`` URL.
 *  3. Verifies the object actually exists in R2 — if not, throws
 *     ``ValidationError`` so the admin gets a clear "re-upload needed"
 *     message instead of another doomed job.
 *  4. Enqueues a fresh BullMQ job and rewrites the Redis jobid pointer.
 *
 * Returns the new BullMQ job id.
 */
export async function retryVideoJob(
  contentId: string,
  userId: string,
): Promise<{ jobId: string; contentId: string }> {
  const content = await prisma.content.findUnique({
    where: { id: contentId },
    include: { video: true },
  });
  if (!content) throw new NotFoundError("Content not found");
  if (content.type !== "Video" || !content.video?.source) {
    throw new ValidationError("Content is not a video with a source upload");
  }

  const sourceKey = keyFromUrl(content.video.source);
  if (!sourceKey) {
    throw new ValidationError(
      `Cannot derive R2 key from source URL: ${content.video.source}`,
    );
  }

  const exists = await objectExists(sourceKey).catch((err) => {
    logger.error(
      { err, sourceKey, contentId },
      "[retryVideoJob] HEAD source failed",
    );
    throw new ValidationError(
      `Failed to verify source in R2: ${(err as Error).message}`,
    );
  });
  if (!exists) {
    throw new ValidationError(
      `Source video missing in R2 (key=${sourceKey}). Re-upload the file via the content editor, then retry.`,
    );
  }

  const jobId = await enqueueVideoJob({
    contentId: content.id,
    sourceUrl: content.video.source,
    sourceKey,
    outputFormat: "hls",
    resolution: "1080p",
    userId,
  });
  logger.info(
    { contentId, jobId, userId },
    "[retryVideoJob] re-enqueued video processing",
  );
  return { jobId, contentId: content.id };
}
