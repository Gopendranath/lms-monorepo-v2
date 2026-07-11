import { permissionStatementList } from "@lms/types";
import type { UserRole } from "@/hooks/use-users";

/**
 * Display-only metadata for the permission system.
 * The actual permissions are stored in the DB and fetched from the server.
 * `permissionStatementList` is the canonical resource → actions map, shared
 * with the server's better-auth access-control definition.
 */
export { permissionStatementList as PERMISSION_STATEMENTS };

export const roleDescriptions: Record<UserRole, string> = {
  superadmin: "Full access to all platform features and settings.",
  admin: "Manage users, courses, content, enrollments, and platform data.",
  maintainer: "Submit bug reports and edit video timestamps.",
  user: "Standard platform user with no administrative access.",
};
