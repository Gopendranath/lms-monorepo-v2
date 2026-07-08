import { z } from "zod";

export const userRoles = ["superadmin", "admin", "maintainer", "user"] as const;

export type UserRole = (typeof userRoles)[number];

export const userIdSchema = z.string().min(1, "User ID is required");

export const createUserSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email is required"),
  role: z.enum(userRoles).optional(),
  emailVerified: z.boolean().optional(),
});

export const updateUserSchema = z.object({
  name: z.string().min(1, "Name is required").optional(),
  email: z.string().email("Valid email is required").optional(),
  role: z.enum(userRoles).optional(),
  emailVerified: z.boolean().optional(),
});

export const setUserRoleSchema = z.object({
  role: z.enum(userRoles, {
    message: "Role is required and must be a valid role",
  }),
});

export const toggleUserBanSchema = z.object({
  banned: z.boolean({
    message: "Banned status is required and must be a boolean",
  }),
  banReason: z.string().optional(),
});

export const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  role: z.enum(userRoles).optional(),
  search: z.string().optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type SetUserRoleInput = z.infer<typeof setUserRoleSchema>;
export type ToggleUserBanInput = z.infer<typeof toggleUserBanSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
