import { serverFetch } from "@/lib/server-api";
import { requireSession } from "@/lib/session";
import { CourseCatalogClient } from "@/components/course-catalog-client";
import type { PaginatedPublishedCourses } from "@/lib/types";

interface DashboardCoursesPageProps {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
  }>;
}

export default async function DashboardCoursesPage({
  searchParams,
}: DashboardCoursesPageProps) {
  await requireSession();
  const sp = await searchParams;
  const page = Number(sp.page) || 1;
  const limit = Math.min(Number(sp.limit) || 12, 100);
  const search = sp.search?.trim() || undefined;

  let initialData: PaginatedPublishedCourses = {
    courses: [],
    total: 0,
    page,
    limit,
  };
  let error: string | null = null;
  try {
    initialData = await serverFetch<PaginatedPublishedCourses>("/lms/courses", {
      params: { page, limit, search },
    });
  } catch (err) {
    error = err instanceof Error ? err.message : "Failed to load courses";
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Browse courses</h1>
        <p className="text-sm text-muted-foreground">
          {initialData.total === 0
            ? "No published courses yet."
            : `${initialData.total} course${initialData.total === 1 ? "" : "s"} available. Enroll to start learning.`}
        </p>
      </div>

      {error ? (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          {error}
        </div>
      ) : (
        <CourseCatalogClient
          initialData={initialData}
          initialSearch={search ?? ""}
          detailsBasePath="/dashboard/courses"
        />
      )}
    </div>
  );
}
