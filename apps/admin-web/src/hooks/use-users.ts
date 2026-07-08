import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";

export type UserRole = "superadmin" | "admin" | "maintainer" | "user";

export type UserRoleFilter = UserRole | "all";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole | null;
  banned: boolean;
  banReason: string | null;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
  effectivePermissions?: string[];
}

export interface PaginatedResult<T> {
  users: T[];
  total: number;
}

export interface UserFilters {
  page: number;
  limit: number;
  role?: UserRoleFilter;
  search?: string;
}

export interface CreateUserInput {
  name: string;
  email: string;
  role?: UserRole;
  emailVerified?: boolean;
}

export interface UpdateUserInput {
  name?: string;
  email?: string;
  role?: UserRole;
  emailVerified?: boolean;
}

export function useUsers(
  filters: UserFilters,
  initialData?: PaginatedResult<User>,
) {
  return useQuery({
    queryKey: queryKeys.users.list(filters),
    queryFn: () =>
      api("/admin/users").get<PaginatedResult<User>>({
        page: filters.page,
        limit: filters.limit,
        role:
          filters.role === "all" || !filters.role ? undefined : filters.role,
        search: filters.search || undefined,
      }),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
    initialData,
  });
}

export function useUser(userId: string, initialData?: User) {
  return useQuery({
    queryKey: queryKeys.users.detail(userId),
    queryFn: () => api(`/admin/users/${userId}`).get<User>(),
    staleTime: 5 * 60 * 1000,
    initialData,
    enabled: Boolean(userId),
  });
}

function prefetchUsersPage(
  queryClient: ReturnType<typeof useQueryClient>,
  filters: UserFilters,
  page: number,
  totalPages: number,
) {
  if (page < 1 || page > totalPages) return;
  queryClient.prefetchQuery({
    queryKey: queryKeys.users.list({ ...filters, page }),
    queryFn: () =>
      api("/admin/users").get<PaginatedResult<User>>({
        page,
        limit: filters.limit,
        role:
          filters.role === "all" || !filters.role ? undefined : filters.role,
        search: filters.search || undefined,
      }),
    staleTime: 5 * 60 * 1000,
  });
}

export function usePrefetchUsers(filters: UserFilters, totalPages: number) {
  const queryClient = useQueryClient();

  useEffect(() => {
    prefetchUsersPage(queryClient, filters, filters.page - 1, totalPages);
    prefetchUsersPage(queryClient, filters, filters.page + 1, totalPages);
  }, [queryClient, filters, totalPages]);
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateUserInput) => api("/admin/users").post<User>(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success("User created");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, data }: { userId: string; data: UpdateUserInput }) =>
      api(`/admin/users/${userId}`).patch<User>(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success("User updated");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteUser() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => api(`/admin/users/${userId}`).delete(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success("User deleted");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useSetUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) =>
      api(`/admin/users/${userId}/role`).patch<User>({ role }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      // The server resets this user's permissions to the new role's
      // default on role change, so refresh all permission-related views.
      queryClient.invalidateQueries({
        queryKey: ["user", "permissions", variables.userId],
      });
      queryClient.invalidateQueries({
        queryKey: ["users", "with-permission-counts"],
      });
      queryClient.invalidateQueries({ queryKey: ["me", "permissions"] });
      toast.success("Role updated");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useToggleUserBan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      banned,
      banReason,
    }: {
      userId: string;
      banned: boolean;
      banReason?: string;
    }) => api(`/admin/users/${userId}/ban`).post<User>({ banned, banReason }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
      toast.success(variables.banned ? "User banned" : "User unbanned");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}
