import { z } from "zod";

export const permissionResources = [
  "user",
  "session",
  "admin",
  "maintainer",
  "course",
  "content",
  "enrollment",
  "system",
  "audit-log",
  "bug-report",
  "video-timestamp",
] as const;

export const permissionActions = [
  "create",
  "list",
  "get",
  "update",
  "delete",
  "set-role",
  "ban",
  "impersonate",
  "set-password",
  "set-email",
  "list",
  "revoke",
  "assign",
  "read",
  "update",
  "publish",
  "archive",
  "approve",
  "export",
  "edit",
] as const;

export type PermissionResource = (typeof permissionResources)[number];
export type PermissionAction = (typeof permissionActions)[number];

export const editableRoles = ["admin", "maintainer", "user"] as const;
export type EditableRole = (typeof editableRoles)[number];

export const userPermissionSchema = z.object({
  resource: z.string().min(1),
  action: z.string().min(1),
});

export const updateUserPermissionsSchema = z.object({
  permissions: z.array(userPermissionSchema),
});

export type UpdateUserPermissionsInput = z.infer<
  typeof updateUserPermissionsSchema
>;

export interface UserPermissionsMap {
  // resource → action[]
  [resource: string]: string[];
}
