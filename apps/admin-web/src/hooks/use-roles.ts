import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";

interface Role {
  name: string;
  userCount: number;
}

export function useRoles() {
  return useQuery({
    queryKey: queryKeys.roles.list(),
    queryFn: () => api("/admin/roles").get<{ roles: Role[]; total: number }>(),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
}
