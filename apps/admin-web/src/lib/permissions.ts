import type { UserRole } from "@/hooks/use-users";

/**
 * Display-only metadata for the permission system.
 * The actual permissions are stored in the DB and fetched from the server.
 * This file defines the list of available resources and the possible
 * actions for each, used to render checkboxes in the management UI.
 */
export interface PermissionStatement {
  resource: string;
  actions: string[];
}

export const PERMISSION_STATEMENTS: PermissionStatement[] = [
  {
    resource: "user",
    actions: [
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
  },
  { resource: "session", actions: ["list", "revoke", "delete"] },
  { resource: "admin", actions: ["create", "delete", "list"] },
  { resource: "maintainer", actions: ["assign", "revoke"] },
  {
    resource: "course",
    actions: ["create", "read", "update", "delete", "publish", "archive"],
  },
  {
    resource: "content",
    actions: ["create", "read", "update", "delete", "publish"],
  },
  {
    resource: "enrollment",
    actions: ["create", "read", "update", "delete", "approve"],
  },
  { resource: "system", actions: ["read", "update"] },
  { resource: "audit-log", actions: ["read", "export"] },
  { resource: "bug-report", actions: ["create", "read"] },
  { resource: "video-timestamp", actions: ["edit"] },
];

export const roleDescriptions: Record<UserRole, string> = {
  superadmin: "Full access to all platform features and settings.",
  admin: "Manage users, courses, content, enrollments, and platform data.",
  maintainer: "Submit bug reports and edit video timestamps.",
  user: "Standard platform user with no administrative access.",
};
