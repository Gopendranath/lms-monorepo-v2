"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";

export type UserPermissionsMap = Record<string, string[]>;

interface UserListItem {
  id: string;
  name: string;
  email: string;
  role: string | null;
  _count: { permissions: number };
}

export function useUserPermissions(userId: string | undefined) {
  return useQuery<UserPermissionsMap>({
    queryKey: ["user", "permissions", userId],
    queryFn: () =>
      api(`/admin/permissions/user/${userId}`).get<UserPermissionsMap>(),
    enabled: Boolean(userId),
  });
}

export function useUpdateUserPermissions(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      permissions: { resource: string; action: string }[];
    }) => api(`/admin/permissions/user/${userId}`).put(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["user", "permissions", userId],
      });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["me", "permissions"] });
      toast.success("Permissions updated");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useResetUserPermissions(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api(`/admin/permissions/user/${userId}/reset`).post({}),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["user", "permissions", userId],
      });
      queryClient.invalidateQueries({ queryKey: ["me", "permissions"] });
      toast.success("Permissions reset to role default");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useUsersWithPermissionCounts() {
  return useQuery<UserListItem[]>({
    queryKey: ["users", "with-permission-counts"],
    queryFn: () => api("/admin/permissions/users").get<UserListItem[]>(),
  });
}
