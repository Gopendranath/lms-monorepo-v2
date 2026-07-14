import { z } from "zod";

const objectId = z.string().min(1).max(64);

export const commentCreateSchema = z.object({
  text: z.string().trim().min(1).max(4000),
  parentId: z.string().min(1).max(64).optional(),
});

export const commentListParamsSchema = z.object({
  courseId: objectId,
  contentId: objectId,
});

export type CommentCreateInput = z.infer<typeof commentCreateSchema>;
