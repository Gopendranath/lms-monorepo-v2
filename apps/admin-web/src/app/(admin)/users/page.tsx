import { serverFetch } from "@/lib/server-api";
import { UsersClient } from "./users-client";
import {
  type UserFilters,
  type UserRole,
  type UserRoleFilter,
  type PaginatedResult,
  type User,
} from "@/hooks/use-users";

const USER_ROLES: readonly UserRole[] = [
  "superadmin",
  "admin",
  "maintainer",
  "user",
];

function parseRoleFilter(value: string | undefined): UserRoleFilter {
  if (!value) return "all";
  if ((USER_ROLES as readonly string[]).includes(value)) {
    return value as UserRole;
  }
  return "all";
}

interface UsersPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    role?: string;
  }>;
}

export default async function UsersPage({ searchParams }: UsersPageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const limit = 10;
  const search = params.search ?? "";
  const role = parseRoleFilter(params.role);

  const filters: UserFilters = { page, limit, role, search };

  const initialData = await serverFetch<PaginatedResult<User>>("/admin/users", {
    params: {
      page,
      limit,
      role: role === "all" ? undefined : role,
      search: search || undefined,
    },
  });

  return <UsersClient initialFilters={filters} initialData={initialData} />;
}
