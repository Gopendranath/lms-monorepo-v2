import { z } from "zod";

const objectId = z.string().min(1).max(64);

export const noteCreateSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  timestampSec: z
    .number()
    .finite()
    .min(0)
    .max(60 * 60 * 24)
    .nullable()
    .optional(),
});

export const noteUpdateSchema = z
  .object({
    text: z.string().trim().min(1).max(4000).optional(),
    timestampSec: z
      .number()
      .finite()
      .min(0)
      .max(60 * 60 * 24)
      .nullable()
      .optional(),
  })
  .refine((v) => v.text !== undefined || v.timestampSec !== undefined, {
    message: "Provide at least one of text or timestampSec",
  });

export const noteIdParamSchema = z.object({
  noteId: objectId,
});

export const noteListParamsSchema = z.object({
  courseId: objectId,
  contentId: objectId,
});

export type NoteCreateInput = z.infer<typeof noteCreateSchema>;
export type NoteUpdateInput = z.infer<typeof noteUpdateSchema>;
