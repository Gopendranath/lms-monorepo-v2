import { serverFetch } from "@/lib/server-api";
import { EnrollmentsClient } from "./enrollments-client";
import type {
  EnrollmentFilters,
  PaginatedResult,
  Enrollment,
} from "@/hooks/use-enrollments";

interface EnrollmentsPageProps {
  searchParams: Promise<{
    page?: string;
    status?: string;
  }>;
}

export default async function EnrollmentsPage({
  searchParams,
}: EnrollmentsPageProps) {
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const limit = 10;
  const status = params.status ?? "all";

  const filters: EnrollmentFilters = { page, limit, status };

  const initialData = await serverFetch<PaginatedResult<Enrollment>>(
    "/admin/enrollments",
    {
      params: {
        page,
        limit,
        status: status === "all" ? undefined : status,
      },
    },
  );

  return (
    <EnrollmentsClient initialFilters={filters} initialData={initialData} />
  );
}
