import { prisma } from "@lms/db";
import type { PermissionResource, PermissionAction } from "@lms/types";

/**
 * In-memory cache of userId → Set<"resource:action"> permissions.
 * Loaded lazily per user and invalidated when a user's permissions change.
 *
 * Superadmin is special-cased: always full access.
 * Role is a label only — permissions are stored per user.
 */

type PermissionsSet = Set<string>;
type PermissionsMap = Map<string, PermissionsSet>;

let cache: PermissionsMap | null = null;
let loadedAt = 0;
const TTL_MS = 60_000;

export function invalidatePermissionsCache(userId?: string): void {
  if (!userId) {
    cache = null;
    loadedAt = 0;
    return;
  }
  cache?.delete(userId);
}

async function ensureLoaded(): Promise<PermissionsMap> {
  const now = Date.now();
  if (cache && now - loadedAt < TTL_MS) return cache;

  const all = await prisma.userPermission.findMany({
    select: { userId: true, resource: true, action: true },
  });

  const map: PermissionsMap = new Map();
  for (const p of all) {
    if (!map.has(p.userId)) map.set(p.userId, new Set());
    map.get(p.userId)!.add(`${p.resource}:${p.action}`);
  }

  cache = map;
  loadedAt = now;
  return cache;
}

export async function getUserPermissions(
  userId: string,
): Promise<PermissionsSet> {
  const map = await ensureLoaded();
  const cached = map.get(userId);
  if (cached) return cached;
  // Cache miss (e.g., after invalidatePermissionsCache(userId) removed the
  // entry but the rest of the cache is still within its TTL). Re-populate
  // from the database so callers always see the freshest data.
  const perms = await prisma.userPermission.findMany({
    where: { userId },
    select: { resource: true, action: true },
  });
  const set = new Set(perms.map((p) => `${p.resource}:${p.action}` as const));
  map.set(userId, set);
  return set;
}

export async function hasUserPermission(
  userId: string,
  resource: PermissionResource | string,
  action: PermissionAction | string,
): Promise<boolean> {
  const perms = await getUserPermissions(userId);
  return perms.has(`${resource}:${action}`);
}

export async function getMyPermissions(
  role: string | null | undefined,
  userId?: string,
) {
  if (role === "superadmin") return ["*:all"];
  if (!userId) return [];
  const perms = await getUserPermissions(userId);
  return Array.from(perms);
}

export async function getUserPermissionsMap(userId: string) {
  const perms = await getUserPermissions(userId);
  const map: { [resource: string]: string[] } = {};
  for (const key of perms) {
    const [resource, action] = key.split(":");
    if (!resource || !action) continue;
    const bucket = map[resource] ?? (map[resource] = []);
    if (!bucket.includes(action)) bucket.push(action);
  }
  return map;
}

export async function listAllUsersWithPermissions() {
  const users = await prisma.user.findMany({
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
