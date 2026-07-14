import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@lms/ui/components/button";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { requireAdmin } from "@/lib/session";
import { CourseDetailClient } from "./course-detail-client";
import type { CourseDetail, PaginatedSections } from "@/hooks/use-courses";

interface CourseDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function CourseDetailPage({
  params,
}: CourseDetailPageProps) {
  await requireAdmin();
  const { id } = await params;

  let course: CourseDetail;
  let initialSections: PaginatedSections;
  try {
    [course, initialSections] = await Promise.all([
      serverFetch<CourseDetail>(`/admin/courses/${id}`),
      serverFetch<PaginatedSections>(`/admin/courses/${id}/sections`, {
        params: { limit: 100 },
      }),
    ]);
  } catch (err) {
    if (err instanceof ServerApiError && err.status === 404) notFound();
    throw err;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href="/courses"
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="mr-1 size-4" />
          Back to Courses
        </Link>
      </div>
      <CourseDetailClient
        courseId={id}
        initialCourse={course}
        initialSections={initialSections}
      />
    </div>
  );
}
