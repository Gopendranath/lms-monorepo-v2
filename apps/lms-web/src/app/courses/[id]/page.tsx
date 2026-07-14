import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  PlayCircle,
  Users,
} from "lucide-react";
import { Button } from "@lms/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Badge } from "@lms/ui/components/badge";
import { Separator } from "@lms/ui/components/separator";
import { serverFetch, ServerApiError } from "@/lib/server-api";
import { getSession } from "@/lib/session";
import { CourseEnrollButton } from "@/components/course-enroll-button";
import { CourseCurriculum } from "@/components/course-curriculum";
import { MarketingShell } from "@/components/marketing-shell";
import type { CoursePreview } from "@/lib/types";
import type { MyEnrollmentsResponse } from "@/hooks/use-enrollments";

interface CourseDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function CoursePreviewPage({
  params,
}: CourseDetailPageProps) {
  const { id } = await params;
  const session = await getSession();

  let course: CoursePreview | null = null;
  try {
    course = await serverFetch<CoursePreview>(`/lms/courses/${id}`);
  } catch {
    notFound();
  }
  if (!course) notFound();

  // Only seed enrollment data when the request is authenticated. The
  // /lms/enrollments/me endpoint 401s for guests and the button handles
  // the signed-out case below.
  let initialEnrollments: MyEnrollmentsResponse | undefined;
  if (session) {
    try {
      initialEnrollments = await serverFetch<MyEnrollmentsResponse>(
        "/lms/enrollments/me",
        { params: { page: 1, limit: 100 } },
      );
    } catch (err) {
      if (!(err instanceof ServerApiError) || err.status !== 401) {
        // Surface non-401 failures (e.g. 5xx) in server logs but don't
        // block the page render — the client query will retry.
        console.error("failed to load initial enrollments", err);
      }
    }
  }

  const totalContents = course.sections.reduce(
    (sum, section) => sum + section.contents.length,
    0,
  );

  return (
    <MarketingShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <Button
          variant="ghost"
          size="sm"
          className="mb-6"
          render={<Link href="/courses" />}
        >
          <ArrowLeft className="mr-1.5 size-4" />
          Back to catalog
        </Button>

        <div className="grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <Badge variant="secondary">
                  {course.price > 0 ? `$${course.price.toFixed(2)}` : "Free"}
                </Badge>
                <Badge variant="outline">
                  {course._count.enrollments} enrolled
                </Badge>
              </div>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {course.title}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                By {course.author.name}
              </p>
              <p className="mt-4 text-base leading-relaxed text-foreground/90">
                {course.description}
              </p>
            </div>

            <Separator />

            <div>
              <h2 className="mb-4 text-xl font-semibold">
                What you&apos;ll get
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border bg-card p-4">
                  <BookOpen className="mb-2 size-5 text-primary" />
                  <p className="text-sm font-medium">
                    {course._count.sections} sections
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Structured curriculum
                  </p>
                </div>
                <div className="rounded-lg border bg-card p-4">
                  <PlayCircle className="mb-2 size-5 text-primary" />
                  <p className="text-sm font-medium">{totalContents} lessons</p>
                  <p className="text-xs text-muted-foreground">
                    Video, text, quizzes
                  </p>
                </div>
                <div className="rounded-lg border bg-card p-4">
                  <Users className="mb-2 size-5 text-primary" />
                  <p className="text-sm font-medium">
                    {course._count.enrollments} learners
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Join the community
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h2 className="mb-4 text-xl font-semibold">Curriculum</h2>
              {course.sections.length === 0 ? (
                <Card>
                  <CardContent className="py-8 text-center text-muted-foreground">
                    The instructor hasn&apos;t published any sections for
                    preview yet.
                  </CardContent>
                </Card>
              ) : (
                <CourseCurriculum
                  courseId={course.id}
                  sections={course.sections}
                />
              )}
            </div>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-20 lg:self-start">
            <Card>
              <CardHeader>
                <CardTitle>
                  {course.price > 0
                    ? `$${course.price.toFixed(2)}`
                    : "Free course"}
                </CardTitle>
                <CardDescription>
                  {course.price > 0
                    ? "One-time payment. Lifetime access after enrollment."
                    : "Enroll for free and start learning right away."}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {session ? (
                  <CourseEnrollButton
                    courseId={course.id}
                    price={course.price}
                    initialEnrollments={initialEnrollments}
                  />
                ) : (
                  <>
                    <Button
                      className="w-full"
                      render={<Link href="/register" />}
                    >
                      <GraduationCap className="mr-1.5 size-4" />
                      Sign up to enroll
                    </Button>
                    <Button
                      variant="outline"
                      className="w-full"
                      render={<Link href="/login" />}
                    >
                      Already have an account? Sign in
                    </Button>
                  </>
                )}
                <p className="text-center text-xs text-muted-foreground">
                  {course._count.enrollments} learners already enrolled
                </p>
              </CardContent>
            </Card>
          </aside>
        </div>
      </div>
    </MarketingShell>
  );
}
