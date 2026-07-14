import { z } from "zod";

export const enrollSchema = z.object({
  courseId: z.string().min(1, "Course id is required"),
});

export const unenrollSchema = z.object({
  courseId: z.string().min(1, "Course id is required"),
});

export const listMyEnrollmentsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  status: z.string().optional(),
});

export type EnrollInput = z.infer<typeof enrollSchema>;
export type UnenrollInput = z.infer<typeof unenrollSchema>;
export type ListMyEnrollmentsQuery = z.infer<
  typeof listMyEnrollmentsQuerySchema
>;
