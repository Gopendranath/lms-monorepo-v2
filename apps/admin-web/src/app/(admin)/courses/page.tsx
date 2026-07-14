import { serverFetch } from "@/lib/server-api";
import { requireAdmin } from "@/lib/session";
import { CoursesClient } from "./courses-client";
import type {
  CourseFilters,
  PaginatedResult,
  Course,
} from "@/hooks/use-courses";

interface CoursesPageProps {
  searchParams: Promise<{
    page?: string;
    search?: string;
    published?: string;
  }>;
}

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
  await requireAdmin();
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const limit = 10;
  const search = params.search ?? "";
  const published = params.published ?? "all";

  const filters: CourseFilters = { page, limit, published, search };

  const initialData = await serverFetch<PaginatedResult<Course>>(
    "/admin/courses",
    {
      params: {
        page,
        limit,
        published:
          published === "all"
            ? undefined
            : published === "published"
              ? "true"
              : "false",
        search: search || undefined,
      },
    },
  );

  return <CoursesClient initialFilters={filters} initialData={initialData} />;
}
