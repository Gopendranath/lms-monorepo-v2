import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Badge } from "@lms/ui/components/badge";
import { serverFetch } from "@/lib/server-api";
import { CourseCatalogClient } from "@/components/course-catalog-client";
import { MarketingShell } from "@/components/marketing-shell";
import type { PaginatedPublishedCourses } from "@/lib/types";

interface CoursesPageProps {
  searchParams: Promise<{
    page?: string;
    limit?: string;
    search?: string;
  }>;
}

export default async function CoursesPage({ searchParams }: CoursesPageProps) {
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
    <MarketingShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8">
          <Badge variant="secondary" className="mb-3">
            Course catalog
          </Badge>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Browse courses
          </h1>
          <p className="mt-2 text-muted-foreground">
            Explore {initialData.total} published course
            {initialData.total === 1 ? "" : "s"}. Sign in to enroll.
          </p>
        </div>

        {error ? (
          <Card>
            <CardContent className="py-10 text-center text-muted-foreground">
              {error}
            </CardContent>
          </Card>
        ) : (
          <CourseCatalogClient
            initialData={initialData}
            initialSearch={search ?? ""}
          />
        )}

        {initialData.courses.length === 0 && !error ? (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>No courses found</CardTitle>
              <CardDescription>
                Try a different search term or check back later.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : null}
      </div>
    </MarketingShell>
  );
}
