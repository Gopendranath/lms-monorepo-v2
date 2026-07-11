import { prisma } from "@lms/db";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../lib/errors.js";
import {
  getUserPermissions,
  invalidatePermissionsCache,
  getMyPermissions as getMyPermissionsCache,
} from "../../lib/permissions-cache.js";
import type {
  UpdateUserPermissionsInput,
  UserRole,
  ListUsersWithPermissionsQuery,
} from "@lms/types";

/**
 * Role default templates. When a user is created, they receive the
 * default set for their role. The superadmin can then edit each user's
 * permissions individually via the UI.
 */
export const ROLE_DEFAULTS: Record<
  UserRole,
  { resource: string; action: string }[]
> = {
  superadmin: [],
  admin: [
    { resource: "user", action: "create" },
    { resource: "user", action: "list" },
    { resource: "user", action: "get" },
    { resource: "user", action: "update" },
    { resource: "user", action: "delete" },
    { resource: "user", action: "set-role" },
    { resource: "user", action: "ban" },
    { resource: "user", action: "impersonate" },
    { resource: "user", action: "set-password" },
    { resource: "user", action: "set-email" },
    { resource: "session", action: "list" },
    { resource: "session", action: "revoke" },
    { resource: "session", action: "delete" },
    { resource: "admin", action: "create" },
    { resource: "admin", action: "delete" },
    { resource: "admin", action: "list" },
    { resource: "maintainer", action: "assign" },
    { resource: "maintainer", action: "revoke" },
    { resource: "course", action: "create" },
    { resource: "course", action: "read" },
    { resource: "course", action: "update" },
    { resource: "course", action: "delete" },
    { resource: "course", action: "publish" },
    { resource: "course", action: "archive" },
    { resource: "content", action: "create" },
    { resource: "content", action: "read" },
    { resource: "content", action: "update" },
    { resource: "content", action: "delete" },
    { resource: "content", action: "publish" },
    { resource: "enrollment", action: "create" },
    { resource: "enrollment", action: "read" },
    { resource: "enrollment", action: "update" },
    { resource: "enrollment", action: "delete" },
    { resource: "enrollment", action: "approve" },
    { resource: "system", action: "read" },
    { resource: "system", action: "update" },
    { resource: "audit-log", action: "read" },
    { resource: "audit-log", action: "export" },
    { resource: "bug-report", action: "create" },
    { resource: "bug-report", action: "read" },
    { resource: "video-timestamp", action: "edit" },
  ],
  maintainer: [
    { resource: "bug-report", action: "create" },
    { resource: "bug-report", action: "read" },
    { resource: "video-timestamp", action: "edit" },
  ],
  user: [],
};

export function getRoleDefaults(role: UserRole) {
  return ROLE_DEFAULTS[role] ?? [];
}

export async function getMyPermissions(
  role: string | null | undefined,
  userId: string | undefined,
) {
  return getMyPermissionsCache(role, userId);
}

export async function getUserPermissionsMap(userId: string) {
  if (!userId) return {};
  const perms = await getUserPermissions(userId);
  const map: Record<string, string[]> = {};
  for (const key of perms) {
    const [resource, action] = key.split(":");
    if (!resource || !action) continue;
    const bucket = map[resource] ?? (map[resource] = []);
    if (!bucket.includes(action)) bucket.push(action);
  }
  return map;
}

export async function listAllUsersWithPermissions(
  filters: ListUsersWithPermissionsQuery = {},
) {
  const andConditions: Array<Record<string, unknown>> = [];

  if (filters.role) {
    andConditions.push({ role: filters.role });
  }

  if (filters.scope) {
    const permFilter: { resource: string; action?: string } = {
      resource: filters.scope,
    };
    if (filters.action) {
      permFilter.action = filters.action;
    }
    andConditions.push({
      OR: [{ role: "superadmin" }, { permissions: { some: permFilter } }],
    });
  }

  const users = await prisma.user.findMany({
    where: andConditions.length > 0 ? { AND: andConditions } : undefined,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      _count: { select: { permissions: true } },
    },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
  return users;
}

async function ensureUserExists(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
  if (!user) throw new NotFoundError("User not found");
  return user;
}

export async function updateUserPermissions(
  userId: string,
  input: UpdateUserPermissionsInput,
) {
  await ensureUserExists(userId);

  const seen = new Set<string>();
  const rows: { userId: string; resource: string; action: string }[] = [];
  for (const p of input.permissions) {
    const key = `${p.resource}:${p.action}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ userId, resource: p.resource, action: p.action });
  }

  await prisma.$transaction([
    prisma.userPermission.deleteMany({ where: { userId } }),
    ...rows.map((r) => prisma.userPermission.create({ data: r })),
  ]);

  invalidatePermissionsCache(userId);
  return rows;
}

export async function resetUserPermissionsToRoleDefault(userId: string) {
  const user = await ensureUserExists(userId);
  const role = user.role as UserRole | null;
  if (!role) throw new ValidationError("User has no role assigned");
  if (role === "superadmin") {
    throw new ForbiddenError(
      "Superadmin permissions cannot be reset (always full)",
    );
  }
  return updateUserPermissions(userId, { permissions: getRoleDefaults(role) });
}

/**
 * Seed default permissions for a newly created user based on their role.
 * Called from the user service when creating a user.
 */
export async function seedDefaultPermissionsForUser(
  userId: string,
  role: UserRole,
) {
  const defaults = getRoleDefaults(role);
  if (defaults.length === 0) return [];
  return updateUserPermissions(userId, { permissions: defaults });
}
