import { z } from "zod";

// Video processing — schema for the server → client status poll endpoint.
// The pipeline is asynchronous (Modal can take minutes), so the admin
// upload manager polls ``GET /api/v1/admin/content/:id/processing`` while
// the file is being transcoded. The schema intentionally mirrors the
// BullMQ job shape so the server can translate it 1:1.

export const videoProcessingStatusValues = [
  "missing",
  "queued",
  "active",
  "completed",
  "failed",
] as const;

export type VideoProcessingStatus =
  (typeof videoProcessingStatusValues)[number];

export const videoJobResultSchema = z.object({
  contentId: z.string(),
  playlistUrl: z.string().nullable(),
  thumbnailUrl: z.string().nullable().optional(),
  spriteUrl: z.string().nullable().optional(),
  spriteVttUrl: z.string().nullable().optional(),
  captionsUrl: z.string().nullable().optional(),
  transcriptTextUrl: z.string().nullable().optional(),
  durationMs: z.number().int().nonnegative(),
  language: z.string().nullable().optional(),
});
export type VideoJobResultDto = z.infer<typeof videoJobResultSchema>;

export const videoProcessingStatusSchema = z.object({
  /** ``missing`` when the server has no record of a job for this content
   *  (never enqueued, expired from Redis, or already cleaned up). */
  status: z.enum(videoProcessingStatusValues),
  /** 0–100. Always 0 when status is ``queued`` or ``missing``; 100 when
   *  ``completed`` or ``failed`` (failed jobs may be <100 if the failure
   *  happened mid-progress). */
  progress: z.number().int().min(0).max(100),
  /** Human-readable failure reason. ``null`` unless ``status="failed"``. */
  error: z.string().nullable(),
  /** Pipeline outputs. ``null`` until ``status="completed"``. */
  result: videoJobResultSchema.nullable(),
});
export type VideoProcessingStatusDto = z.infer<
  typeof videoProcessingStatusSchema
>;
