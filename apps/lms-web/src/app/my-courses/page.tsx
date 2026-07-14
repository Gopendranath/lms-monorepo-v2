import { requireSession } from "@/lib/session";
import { serverFetch } from "@/lib/server-api";
import { MyCoursesList } from "@/components/my-courses-list";
import type { MyEnrollmentsResponse } from "@/hooks/use-enrollments";

export default async function MyCoursesPage() {
  await requireSession();

  let initial: MyEnrollmentsResponse = {
    enrollments: [],
    total: 0,
    page: 1,
    limit: 20,
  };

  try {
    initial = await serverFetch<MyEnrollmentsResponse>("/lms/enrollments/me", {
      params: { page: 1, limit: 20 },
    });
  } catch {
    /* render empty */
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My courses</h1>
        <p className="text-sm text-muted-foreground">
          {initial.total === 0
            ? "You haven't enrolled in any courses yet."
            : `You are enrolled in ${initial.total} course${initial.total === 1 ? "" : "s"}.`}
        </p>
      </div>
      <MyCoursesList initialData={initial} />
    </div>
  );
}
