"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Loader2, PlayCircle, Trash2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Button } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import { Progress } from "@lms/ui/components/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@lms/ui/components/alert-dialog";
import {
  useUnenroll,
  type MyEnrollmentsResponse,
} from "@/hooks/use-enrollments";

interface MyCoursesListProps {
  initialData: MyEnrollmentsResponse;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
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

export function MyCoursesList({ initialData }: MyCoursesListProps) {
  const router = useRouter();
  const unenroll = useUnenroll();
  const [pendingId, setPendingId] = useState<string | null>(null);

  async function handleUnenroll(courseId: string) {
    setPendingId(courseId);
    try {
      await unenroll.mutateAsync(courseId);
      router.refresh();
    } finally {
      setPendingId(null);
    }
  }

  if (initialData.enrollments.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <BookOpen className="mx-auto mb-3 size-10 text-muted-foreground opacity-50" />
          <p className="text-sm text-muted-foreground">
            You haven&apos;t enrolled in any courses yet.
          </p>
          <Button className="mt-4" onClick={() => router.push("/courses")}>
            Browse the catalog
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {initialData.enrollments.map((enrollment) => (
        <Card key={enrollment.id}>
          <CardHeader>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <CardTitle className="line-clamp-1">
                  {enrollment.course.title}
                </CardTitle>
                <CardDescription className="line-clamp-2">
                  {enrollment.course.description}
                </CardDescription>
              </div>
              <Badge
                variant={
                  enrollment.status === "active" ? "default" : "secondary"
                }
              >
                {statusLabel(enrollment.status)}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
                <span>Progress</span>
                <span>{Math.round(enrollment.progress)}%</span>
              </div>
              <Progress value={enrollment.progress} />
            </div>
            <p className="text-xs text-muted-foreground">
              Enrolled {formatDate(enrollment.enrolledAt)} · by{" "}
              {enrollment.course.author.name}
            </p>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                className="flex-1"
                disabled={enrollment.status !== "active"}
                render={<Link href={`/my-courses/${enrollment.courseId}`} />}
              >
                <PlayCircle className="mr-1.5 size-4" />
                {enrollment.status === "active" ? "Continue" : "Not accessible"}
              </Button>
              <AlertDialog>
                <AlertDialogTrigger
                  render={
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-destructive"
                    />
                  }
                >
                  <Trash2 className="size-4" />
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>
                      Unenroll from this course?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                      You will lose access to &quot;{enrollment.course.title}
                      &quot;. This cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => handleUnenroll(enrollment.courseId)}
                      disabled={pendingId === enrollment.courseId}
                    >
                      {pendingId === enrollment.courseId ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : null}
                      Unenroll
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
