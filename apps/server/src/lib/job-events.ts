import { EventEmitter } from "node:events";
import type { VideoProcessingStatusDto } from "@lms/types";
import { buildJobStatus } from "../services/admin/video-processing.service.js";

/**
 * Process-local pub/sub for video-processing job updates. The BullMQ
 * worker emits on every state transition; the SSE route subscribes per
 * client connection and fans the event out as a Server-Sent Event.
 *
 * Single-process: works because the worker lives in the same Node
 * process as the HTTP server (``apps/server/src/index.ts`` imports
 * ``./workers/video.js``). When the server is scaled horizontally, swap
 * the implementation for an ``ioredis`` pub/sub channel — the
 * ``subscribeJob`` / ``notifyJobUpdate`` interface stays the same so
 * the route + worker do not change.
 *
 * The emitter is created with an elevated listener cap because every
 * SSE client adds a listener; the default 10 would print a warning at
 * ~10 concurrent admin tabs watching the same job.
 */
const emitter = new EventEmitter();
emitter.setMaxListeners(0);

export type JobEventType = "progress" | "completed" | "failed" | "snapshot";

export type JobEvent = {
  type: JobEventType;
  payload: VideoProcessingStatusDto;
};

/**
 * Resolve a BullMQ job (looked up via the "video" queue), build its
 * public status DTO, and emit it on the per-jobId channel. Silently
 * no-ops if the job has aged out of the queue — the SSE route will
 * see no events and the client will fall back to polling the status
 * endpoint on its next reconnect.
 */
export async function notifyJobUpdate(
  jobId: string,
  type: JobEventType,
): Promise<void> {
  const { videoQueue } = await import("../workers/video.js");
  const job = await videoQueue.getJob(jobId);
  if (!job) return;
  const payload = await buildJobStatus(job);
  emitter.emit(jobId, { type, payload } satisfies JobEvent);
}

/**
 * Subscribe to job updates for a single jobId. The listener is invoked
 * synchronously for every emitted event. Returns an unsubscribe
 * function — call it on client disconnect to avoid leaking listeners
 * (the EventEmitter cap would still allow growth otherwise).
 */
export function subscribeJob(
  jobId: string,
  listener: (event: JobEvent) => void,
): () => void {
  emitter.on(jobId, listener);
  return () => emitter.off(jobId, listener);
}
