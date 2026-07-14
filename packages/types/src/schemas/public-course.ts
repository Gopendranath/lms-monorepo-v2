import { z } from "zod";

export const publicListCoursesQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  search: z.string().optional(),
});

export type PublicListCoursesQuery = z.infer<
  typeof publicListCoursesQuerySchema
>;
