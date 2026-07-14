import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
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
import { serverFetch } from "@/lib/server-api";
import { getSession } from "@/lib/session";
import { MarketingShell } from "@/components/marketing-shell";
import type { PaginatedPublishedCourses } from "@/lib/types";

interface FeaturedCourse {
  id: string;
  title: string;
  description: string;
  thumbnail: string | null;
  price: number;
  _count: { sections: number; enrollments: number };
}

interface FeaturedResponse {
  courses: FeaturedCourse[];
  total: number;
}

const features = [
  {
    icon: BookOpen,
    title: "Structured curriculum",
    body: "Hand-crafted courses with sections, content, and progress tracking.",
  },
  {
    icon: PlayCircle,
    title: "Multi-format content",
    body: "Video, markdown, quizzes, and capstone projects in one place.",
  },
  {
    icon: Users,
    title: "Track your learning",
    body: "Resume where you left off. Progress is saved automatically.",
  },
];

export default async function Home() {
  const session = await getSession();
  let featured: PaginatedPublishedCourses = {
    courses: [],
    total: 0,
    page: 1,
    limit: 3,
  };
  try {
    const data = await serverFetch<FeaturedResponse>("/lms/courses", {
      params: { limit: 3 },
    });
    featured = { ...data, page: 1, limit: 3 };
  } catch {
    /* backend may be offline */
  }

  return (
    <MarketingShell>
      <section className="border-b bg-gradient-to-b from-background to-muted/40">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-4 py-20 text-center sm:px-6 lg:py-28">
          <Badge variant="secondary" className="gap-1.5">
            <GraduationCap className="size-3.5" />
            Learning Management System
          </Badge>
          <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Learn anything.{" "}
            <span className="text-muted-foreground">At your own pace.</span>
          </h1>
          <p className="max-w-2xl text-balance text-lg text-muted-foreground">
            Browse courses, enroll in seconds, and pick up where you left off.
            Built for learners and maintainers who keep content accurate.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" render={<Link href="/courses" />}>
              Browse courses
              <ArrowRight className="ml-1.5 size-4" />
            </Button>
            {session ? (
              <Button
                size="lg"
                variant="outline"
                render={<Link href="/dashboard" />}
              >
                Go to dashboard
              </Button>
            ) : (
              <Button
                size="lg"
                variant="outline"
                render={<Link href="/register" />}
              >
                Create account
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {features.map((feature) => (
            <Card key={feature.title}>
              <CardHeader>
                <div className="mb-2 flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <feature.icon className="size-5" />
                </div>
                <CardTitle>{feature.title}</CardTitle>
                <CardDescription>{feature.body}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t bg-muted/30">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-8 flex items-end justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                Featured courses
              </h2>
              <p className="text-sm text-muted-foreground">
                {featured.total} course{featured.total === 1 ? "" : "s"}{" "}
                available
              </p>
            </div>
            <Button variant="ghost" render={<Link href="/courses" />}>
              View all
              <ArrowRight className="ml-1.5 size-4" />
            </Button>
          </div>
          {featured.courses.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center text-muted-foreground">
                <BookOpen className="mx-auto mb-3 size-10 opacity-50" />
                <p>No published courses yet. Check back soon.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {featured.courses.map((course) => (
                <Card key={course.id}>
                  <CardHeader>
                    <CardTitle className="line-clamp-1">
                      {course.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-2">
                      {course.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <BookOpen className="size-3" />
                        {course._count.sections} sections
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="size-3" />
                        {course._count.enrollments} enrolled
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-semibold">
                        {course.price > 0
                          ? `$${course.price.toFixed(2)}`
                          : "Free"}
                      </span>
                      <Button
                        size="sm"
                        render={
                          <Link href={`/courses/${course.id}` as never} />
                        }
                      >
                        Preview
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border bg-card p-10 shadow-sm">
          <CheckCircle2 className="mx-auto mb-4 size-10 text-primary" />
          <h3 className="text-2xl font-bold">Ready to start learning?</h3>
          <p className="mt-2 text-muted-foreground">
            Sign in to track progress, enroll in courses, and pick up right
            where you left off.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button render={<Link href="/register" />}>Create account</Button>
            <Button variant="outline" render={<Link href="/login" />}>
              Sign in
            </Button>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
