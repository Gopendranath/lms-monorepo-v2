import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";
import type { UserRole } from "./use-users";

export interface Role {
  name: UserRole;
  description: string;
  permissions: { resource: string; action: string }[];
  userCount: number;
  isSystem: true;
}

export function useRoles() {
  return useQuery({
    queryKey: queryKeys.roles.list(),
    queryFn: () => api("/admin/roles").get<{ roles: Role[]; total: number }>(),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
}
