import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, GraduationCap } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import { Progress } from "@lms/ui/components/progress";
import { Separator } from "@lms/ui/components/separator";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { CourseViewCurriculum } from "@/components/course-view-curriculum";
import type { CourseView } from "@/lib/types";

interface MyCourseViewPageProps {
  params: Promise<{ id: string }>;
}

export default async function MyCourseViewPage({
  params,
}: MyCourseViewPageProps) {
  const { id } = await params;

  let course: CourseView;
  try {
    course = await serverFetch<CourseView>(`/lms/courses/${id}/view`);
  } catch (err) {
    if (
      err instanceof ServerApiError &&
      (err.status === 404 || err.status === 403)
    ) {
      notFound();
    }
    throw err;
  }

  const { completed, total, percent } = course.progress;

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2"
        render={<Link href="/my-courses" />}
      >
        <ArrowLeft className="mr-1.5 size-4" />
        Back to my courses
      </Button>

      {course.coverImage ? (
        <div className="relative aspect-[3/1] w-full overflow-hidden rounded-xl border bg-muted">
          <img
            src={course.coverImage}
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">
            <GraduationCap className="mr-1 size-3" />
            Enrolled
          </Badge>
          <Badge variant="outline" className="capitalize">
            {course.enrollment.status}
          </Badge>
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          {course.title}
        </h1>
        <p className="text-sm text-muted-foreground">By {course.author.name}</p>
        {course.description ? (
          <p className="max-w-3xl whitespace-pre-line text-base leading-relaxed text-foreground/90">
            {course.description}
          </p>
        ) : null}
      </div>

      <Separator />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Your progress</h2>
          <span className="text-sm font-medium text-muted-foreground">
            {percent}%
          </span>
        </div>
        <Progress value={percent} />
        <p className="text-xs text-muted-foreground">
          {completed} of {total} {total === 1 ? "lesson" : "lessons"} complete
          {total === 0 ? " · no lessons yet" : null}
        </p>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="size-4 text-muted-foreground" />
          <h2 className="text-xl font-semibold">Curriculum</h2>
        </div>
        <CourseViewCurriculum courseId={course.id} sections={course.sections} />
      </section>
    </div>
  );
}
