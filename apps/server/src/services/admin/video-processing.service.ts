import { redis } from "@lms/redis";
import type { VideoJob, VideoJobResult } from "../../workers/video.js";
import { videoQueue } from "../../workers/video.js";
import type { VideoProcessingStatusDto } from "@lms/types";
import { debugLog } from "../../lib/debug-log.js";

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
  const state = (await job.getState()) as BullState;
  const progress = typeof job.progress === "number" ? job.progress : 0;
  void debugLog(
    "status",
    `content=${contentId} jobId=${jobId} state=${state} progress=${progress}`,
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
