import { z } from "zod";

export const contentTypes = [
  "Video",
  "Text",
  "Quiz",
  "Capstone",
  "Supplementary",
  "Other",
] as const;

export const contentTypeSchema = z.enum(contentTypes);

// ──────────────────────────────────────────
// Shared file descriptor (used by Video materials,
// Capstone attachments, Supplementary supplements, Other files)
// ──────────────────────────────────────────

export const fileDescriptorSchema = z.object({
  filename: z.string().min(1).max(500),
  size: z.string().min(1).max(64),
  filetype: z.string().min(1).max(128),
  url: z.url(),
});
export type FileDescriptor = z.infer<typeof fileDescriptorSchema>;

// ──────────────────────────────────────────
// Language-keyed string maps (subtitles / transcriptions)
// ──────────────────────────────────────────

export const languageCodeSchema = z
  .string()
  .min(2, "Language code is too short")
  .max(8, "Language code is too long");

export const languageMapSchema = z.record(z.string(), z.url());
export type LanguageMap = z.infer<typeof languageMapSchema>;

// ──────────────────────────────────────────
// Video content
// ──────────────────────────────────────────

export const videoContentSchema = z.object({
  source: z.url().optional().nullable(),
  playlist: z.url().optional().nullable(),
  thumbnail: z.url().optional().nullable(),
  thumbnailSize: z.coerce.number().int().nonnegative().optional().nullable(),
  size: z.coerce.number().int().nonnegative().optional().nullable(),
  sprite: z.url().optional().nullable(),
  spriteVtt: z.url().optional().nullable(),
  materials: z.array(fileDescriptorSchema).optional(),
  subtitles: z
    .array(z.object({ language: languageCodeSchema, url: z.url() }))
    .optional(),
  transcriptions: z
    .array(z.object({ language: languageCodeSchema, url: z.url() }))
    .optional(),
});
export type VideoContentInput = z.infer<typeof videoContentSchema>;

// ──────────────────────────────────────────
// Capstone content
// ──────────────────────────────────────────

export const capstoneContentSchema = z.object({
  configUrl: z.url().optional().nullable(),
  attachments: z.array(fileDescriptorSchema).optional(),
});
export type CapstoneContentInput = z.infer<typeof capstoneContentSchema>;

// ──────────────────────────────────────────
// Timeline / Heatmap
// ──────────────────────────────────────────

const hhmmRegex = /^(\d{2}):(\d{2}):(\d{2})$/;

export const timelineEntrySchema = z.object({
  title: z.string().min(1).max(200),
  start: z.string().regex(hhmmRegex, "start must be HH:MM:SS"),
  end: z.string().regex(hhmmRegex, "end must be HH:MM:SS"),
});
export type TimelineEntryInput = z.infer<typeof timelineEntrySchema>;

export const heatmapEntrySchema = z.object({
  time: z.coerce.number().nonnegative(),
  value: z.coerce.number().nonnegative(),
});
export type HeatmapEntryInput = z.infer<typeof heatmapEntrySchema>;

// ──────────────────────────────────────────
// Create / update content (discriminated union by type)
// ──────────────────────────────────────────

const baseContentFields = {
  title: z.string().min(1, "Title is required").max(200, "Title is too long"),
  description: z
    .string()
    .max(20000, "Description is too long")
    .optional()
    .nullable(),
  order: z.coerce.number().int().min(0).optional(),
};

export const createContentSchema = z.discriminatedUnion("type", [
  z.object({
    ...baseContentFields,
    type: z.literal("Video"),
    video: videoContentSchema.optional(),
    timelines: z.array(timelineEntrySchema).optional(),
    heatmap: z.array(heatmapEntrySchema).optional(),
  }),
  z.object({
    ...baseContentFields,
    type: z.literal("Text"),
    textUrl: z.url("Text content URL is required"),
    markdownUrl: z.url().optional().nullable(),
  }),
  z.object({
    ...baseContentFields,
    type: z.literal("Quiz"),
    quizUrl: z.url("Quiz JSON URL is required"),
    markdownUrl: z.url().optional().nullable(),
    attempts: z.coerce.number().int().positive().optional(),
  }),
  z.object({
    ...baseContentFields,
    type: z.literal("Capstone"),
    markdownUrl: z.url().optional().nullable(),
    capstone: capstoneContentSchema.optional(),
  }),
  z.object({
    ...baseContentFields,
    type: z.literal("Supplementary"),
    markdownUrl: z.url().optional().nullable(),
    description: z.string().max(20000).optional().nullable(),
    supplements: z.array(fileDescriptorSchema).optional(),
  }),
  z.object({
    ...baseContentFields,
    type: z.literal("Other"),
    markdownUrl: z.url().optional().nullable(),
    description: z.string().max(20000).optional().nullable(),
    others: z.array(fileDescriptorSchema).optional(),
  }),
]);
export type CreateContentInput = z.infer<typeof createContentSchema>;

export const updateContentSchema = z
  .object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(20000).nullable().optional(),
    order: z.coerce.number().int().min(0).optional(),
    textUrl: z.url().nullable().optional(),
    quizUrl: z.url().nullable().optional(),
    markdownUrl: z.url().nullable().optional(),
    attempts: z.coerce.number().int().positive().nullable().optional(),
    video: videoContentSchema.optional(),
    capstone: capstoneContentSchema.optional(),
    timelines: z.array(timelineEntrySchema).optional(),
    heatmap: z.array(heatmapEntrySchema).optional(),
    supplements: z.array(fileDescriptorSchema).optional(),
    others: z.array(fileDescriptorSchema).optional(),
  })
  .strict();
export type UpdateContentInput = z.infer<typeof updateContentSchema>;

export const listContentsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  type: contentTypeSchema.optional(),
  search: z.string().optional(),
});
export type ListContentsQuery = z.infer<typeof listContentsQuerySchema>;

// ──────────────────────────────────────────
// R2 presigned upload
// ──────────────────────────────────────────

export const presignUploadSchema = z.object({
  filename: z.string().min(1).max(500),
  contentType: z.string().min(1).max(200),
  size: z.coerce.number().int().positive(),
  kind: z
    .enum([
      "video-source",
      "video-playlist",
      "video-thumbnail",
      "video-material",
      "subtitle",
      "transcription",
      "text-markdown",
      "quiz-json",
      "capstone-config",
      "content-markdown",
      "attachment",
      "supplement",
      "other",
      "course-cover",
      "course-thumbnail",
    ])
    .default("attachment"),
});
export type PresignUploadInput = z.infer<typeof presignUploadSchema>;

export const presignMultipartSchema = z.object({
  filename: z.string().min(1).max(500),
  contentType: z.string().min(1).max(200),
  partSize: z.coerce.number().int().positive().optional(),
  kind: presignUploadSchema.shape.kind,
});
export type PresignMultipartInput = z.infer<typeof presignMultipartSchema>;

export const multipartPartUrlSchema = z.object({
  key: z.string().min(1),
  uploadId: z.string().min(1),
  partNumbers: z
    .array(z.coerce.number().int().min(1).max(10000))
    .min(1)
    .max(10000),
});
export type MultipartPartUrlInput = z.infer<typeof multipartPartUrlSchema>;

export const completeMultipartSchema = z.object({
  key: z.string().min(1),
  uploadId: z.string().min(1),
  parts: z
    .array(
      z.object({
        ETag: z.string().min(1),
        PartNumber: z.coerce.number().int().min(1).max(10000),
      }),
    )
    .min(1),
});
export type CompleteMultipartInput = z.infer<typeof completeMultipartSchema>;

export const ensureUploadSchema = z.object({
  url: z.url(),
});
export type EnsureUploadInput = z.infer<typeof ensureUploadSchema>;

export const deleteUploadSchema = z.object({
  url: z.url(),
});
export type DeleteUploadInput = z.infer<typeof deleteUploadSchema>;

// ──────────────────────────────────────────
// Reorder
// ──────────────────────────────────────────

export const reorderContentsSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1).max(1000),
});
export type ReorderContentsInput = z.infer<typeof reorderContentsSchema>;

export const moveContentSchema = z.object({
  direction: z.enum(["up", "down", "top", "bottom"]),
});
export type MoveContentInput = z.infer<typeof moveContentSchema>;
