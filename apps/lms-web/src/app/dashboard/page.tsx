import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  GraduationCap,
  Library,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Badge } from "@lms/ui/components/badge";
import { Button } from "@lms/ui/components/button";
import { requireSession } from "@/lib/session";
import { serverFetch } from "@/lib/server-api";
import type { MyEnrollmentsResponse } from "@/hooks/use-enrollments";
import type { PaginatedPublishedCourses } from "@/lib/types";

function isMaintainerRole(role: string | null): boolean {
  return role === "maintainer" || role === "superadmin" || role === "admin";
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function statusVariant(
  status: string,
): "default" | "secondary" | "outline" | "destructive" {
  if (status === "active") return "default";
  if (status === "completed") return "default";
  if (status === "pending_payment") return "outline";
  if (status === "cancelled" || status === "rejected") return "destructive";
  return "secondary";
}

function statusLabel(status: string): string {
  switch (status) {
    case "active":
      return "Active";
    case "completed":
      return "Completed";
    case "pending":
      return "Pending approval";
    case "pending_payment":
      return "Pending payment";
    case "cancelled":
      return "Cancelled";
    case "rejected":
      return "Rejected";
    default:
      return status;
  }
}

export default async function DashboardPage() {
  const session = await requireSession();
  const role = session.user.role;

  let enrollments: MyEnrollmentsResponse = {
    enrollments: [],
    total: 0,
    page: 1,
    limit: 5,
  };
  let featured: PaginatedPublishedCourses = {
    courses: [],
    total: 0,
    page: 1,
    limit: 3,
  };

  try {
    [enrollments, featured] = await Promise.all([
      serverFetch<MyEnrollmentsResponse>("/lms/enrollments/me", {
        params: { page: 1, limit: 5 },
      }),
      serverFetch<PaginatedPublishedCourses>("/lms/courses", {
        params: { page: 1, limit: 3 },
      }),
    ]);
  } catch {
    /* show empty states */
  }

  const active = enrollments.enrollments.filter(
    (e) => e.status === "active",
  ).length;
  const completed = enrollments.enrollments.filter(
    (e) => e.status === "completed",
  ).length;
  const inProgress = enrollments.enrollments.filter(
    (e) => e.status === "active" && e.progress > 0 && e.progress < 100,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {session.user.name?.split(" ")[0] ?? "learner"} 👋
          </h1>
          <p className="text-sm text-muted-foreground">
            {enrollments.total === 0
              ? "You haven't enrolled in any courses yet. Browse the catalog to get started."
              : `You have ${active} active and ${completed} completed course${completed === 1 ? "" : "s"}.`}
          </p>
        </div>
        {isMaintainerRole(role) ? (
          <Button
            variant="outline"
            render={<Link href="/dashboard/maintainer" />}
          >
            <Sparkles className="mr-1.5 size-4" />
            Maintainer tools
          </Button>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Enrolled</CardTitle>
            <Library className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{enrollments.total}</div>
            <p className="text-xs text-muted-foreground">Total enrollments</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In progress</CardTitle>
            <GraduationCap className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{inProgress.length}</div>
            <p className="text-xs text-muted-foreground">
              Pick up where you left off
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <BookOpen className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completed}</div>
            <p className="text-xs text-muted-foreground">Keep up the streak</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>My courses</CardTitle>
                <CardDescription>Recent enrollments</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                render={<Link href="/my-courses" />}
              >
                View all
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {enrollments.enrollments.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No enrollments yet.
                <div className="mt-3">
                  <Button size="sm" render={<Link href="/courses" />}>
                    Browse courses
                  </Button>
                </div>
              </div>
            ) : (
              enrollments.enrollments.slice(0, 4).map((enrollment) => (
                <div
                  key={enrollment.id}
                  className="flex items-start justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {enrollment.course.title}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Enrolled {formatDate(enrollment.enrolledAt)} · progress{" "}
                      {Math.round(enrollment.progress)}%
                    </p>
                  </div>
                  <Badge variant={statusVariant(enrollment.status)}>
                    {statusLabel(enrollment.status)}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Discover</CardTitle>
                <CardDescription>New courses you might like</CardDescription>
              </div>
              <Button
                variant="ghost"
                size="sm"
                render={<Link href="/dashboard/courses" />}
              >
                All
                <ArrowRight className="ml-1.5 size-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {featured.courses.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                No published courses yet.
              </div>
            ) : (
              featured.courses.map((course) => (
                <div
                  key={course.id}
                  className="flex items-start justify-between gap-3 rounded-lg border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {course.title}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      {course.description}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    render={<Link href={`/courses/${course.id}` as never} />}
                  >
                    View
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
