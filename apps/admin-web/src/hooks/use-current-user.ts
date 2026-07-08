"use client";

import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { api } from "@/lib/api";
import type { UserRole } from "./use-users";

export interface MePermissionsResponse {
  role: UserRole | null;
  permissions: string[];
}

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: UserRole | null;
}

function normalizeRole(role: unknown): UserRole | null {
  if (
    role === "superadmin" ||
    role === "admin" ||
    role === "maintainer" ||
    role === "user"
  ) {
    return role;
  }
  return null;
}

export function useCurrentUser(): CurrentUser | null {
  const { data } = authClient.useSession();
  const user = data?.user as
    (CurrentUser & { role?: string | null }) | undefined;
  if (!user) return null;
  return { ...user, role: normalizeRole(user.role) };
}

/**
 * Server-driven permission check. Fetches the current user's effective
 * permissions from `GET /admin/permissions/me` and exposes a predicate
 * `hasPermission(resource, action)`.
 */
export function useMyPermissions() {
  const { data, isPending, error, refetch } = useQuery<MePermissionsResponse>({
    queryKey: ["me", "permissions"],
    queryFn: () => api("/admin/permissions/me").get<MePermissionsResponse>(),
    staleTime: 30 * 1000,
  });

  const isSuperadmin = data?.permissions?.includes("*:all") ?? false;
  const granted = new Set(data?.permissions ?? []);

  const hasPermission = (resource: string, action: string) => {
    if (isSuperadmin) return true;
    return granted.has(`${resource}:${action}`);
  };

  return {
    data,
    isPending,
    error,
    refetch,
    isSuperadmin,
    hasPermission,
  };
}

export function useCanChangeRole() {
  const { hasPermission } = useMyPermissions();
  return hasPermission("user", "set-role");
}

export function useCanCreateUser() {
  const { hasPermission } = useMyPermissions();
  return hasPermission("user", "create");
}

export function useCanDeleteUser() {
  const { hasPermission } = useMyPermissions();
  return hasPermission("user", "delete");
}

export function useCanBanUser() {
  const { hasPermission } = useMyPermissions();
  return hasPermission("user", "ban");
}

export function useCanEditUser() {
  const { hasPermission } = useMyPermissions();
  return hasPermission("user", "update");
}

export function useCanManagePermissions() {
  const { isSuperadmin } = useMyPermissions();
  return isSuperadmin;
}
