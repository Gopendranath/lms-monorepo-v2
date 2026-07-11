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
  "analytics",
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
  "revoke",
  "assign",
  "read",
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

/**
 * Canonical resource → actions map. Single source of truth for both
 * server (better-auth access control) and client (UI filter options).
 * Order here is the display order.
 */
export const PERMISSION_STATEMENTS = {
  user: [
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
  ],
  session: ["list", "revoke", "delete"],
  admin: ["create", "delete", "list"],
  maintainer: ["assign", "revoke"],
  course: ["create", "read", "update", "delete", "publish", "archive"],
  content: ["create", "read", "update", "delete", "publish"],
  enrollment: ["create", "read", "update", "delete", "approve"],
  system: ["read", "update"],
  "audit-log": ["read", "export"],
  "bug-report": ["create", "read"],
  "video-timestamp": ["edit"],
  analytics: ["read", "export"],
} as const satisfies Record<string, readonly string[]>;

export type PermissionStatementEntry = {
  resource: keyof typeof PERMISSION_STATEMENTS;
  actions: readonly string[];
};

export const permissionStatementList: readonly PermissionStatementEntry[] = (
  Object.entries(PERMISSION_STATEMENTS) as [
    keyof typeof PERMISSION_STATEMENTS,
    readonly string[],
  ][]
).map(([resource, actions]) => ({ resource, actions }));

/** Flat list of every `resource:action` pair the system knows about. */
export const permissionPairList: readonly {
  resource: string;
  action: string;
}[] = permissionStatementList.flatMap(({ resource, actions }) =>
  actions.map((action) => ({ resource, action })),
);

export const userPermissionSchema = z.object({
  resource: z.string().min(1),
  action: z.string().min(1),
});

export const updateUserPermissionsSchema = z.object({
  permissions: z.array(userPermissionSchema),
});

export const listUsersWithPermissionsQuerySchema = z.object({
  role: z.enum(["superadmin", "admin", "maintainer", "user"]).optional(),
  scope: z.enum(permissionResources).optional(),
  action: z.enum(permissionActions).optional(),
});

export type UpdateUserPermissionsInput = z.infer<
  typeof updateUserPermissionsSchema
>;

export type ListUsersWithPermissionsQuery = z.infer<
  typeof listUsersWithPermissionsQuerySchema
>;

export interface UserPermissionsMap {
  // resource → action[]
  [resource: string]: string[];
}
