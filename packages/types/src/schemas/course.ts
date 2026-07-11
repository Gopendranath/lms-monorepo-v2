import { z } from "zod";

export const createCourseSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title is too long"),
  description: z
    .string()
    .min(1, "Description is required")
    .max(5000, "Description is too long"),
  coverImage: z.url("Cover image must be a valid URL").optional(),
  thumbnail: z.url("Thumbnail must be a valid URL").optional(),
  price: z
    .number()
    .min(0, "Price cannot be negative")
    .max(99999.99, "Price is too large")
    .optional(),
});

export const updateCourseSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title is too long")
    .optional(),
  description: z
    .string()
    .min(1, "Description is required")
    .max(5000, "Description is too long")
    .optional(),
  coverImage: z.url("Cover image must be a valid URL").nullable().optional(),
  thumbnail: z.url("Thumbnail must be a valid URL").nullable().optional(),
  price: z
    .number()
    .min(0, "Price cannot be negative")
    .max(99999.99, "Price is too large")
    .optional(),
  published: z.boolean().optional(),
  archived: z.boolean().optional(),
});

export const listCoursesQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  published: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => (typeof v === "boolean" ? v : v === "true"))
    .optional(),
  archived: z
    .union([z.boolean(), z.enum(["true", "false"])])
    .transform((v) => (typeof v === "boolean" ? v : v === "true"))
    .optional(),
  authorId: z.string().optional(),
  search: z.string().optional(),
});

export const createSectionSchema = z.object({
  title: z.string().min(1, "Title is required").max(200, "Title is too long"),
  description: z.string().max(5000, "Description is too long").optional(),
  order: z.number().int().min(0).optional(),
  isPublic: z.boolean().optional(),
});

export const updateSectionSchema = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title is too long")
    .optional(),
  description: z
    .string()
    .max(5000, "Description is too long")
    .nullable()
    .optional(),
  order: z.number().int().min(0).optional(),
  isPublic: z.boolean().optional(),
});

export const listSectionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
});

export const reorderSectionsSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1).max(1000),
});
export type ReorderSectionsInput = z.infer<typeof reorderSectionsSchema>;

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type ListCoursesQuery = z.infer<typeof listCoursesQuerySchema>;
export type CreateSectionInput = z.infer<typeof createSectionSchema>;
export type UpdateSectionInput = z.infer<typeof updateSectionSchema>;
export type ListSectionsQuery = z.infer<typeof listSectionsQuerySchema>;
