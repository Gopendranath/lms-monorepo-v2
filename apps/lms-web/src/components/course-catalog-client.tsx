"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Search, Users } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Skeleton } from "@lms/ui/components/skeleton";
import { usePublicCourses } from "@/hooks/use-courses";
import type { PaginatedPublishedCourses } from "@/lib/types";

interface CourseCatalogClientProps {
  initialData: PaginatedPublishedCourses;
  initialSearch: string;
  detailsBasePath?: string;
}

export function CourseCatalogClient({
  initialData,
  initialSearch,
  detailsBasePath = "/courses",
}: CourseCatalogClientProps) {
  const [page, setPage] = useState(initialData.page);
  const [search, setSearch] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const limit = initialData.limit;

  const filters = useMemo(
    () => ({ page, limit, search: appliedSearch || undefined }),
    [page, limit, appliedSearch],
  );

  const isInitialQuery = useMemo(
    () =>
      JSON.stringify(filters) ===
      JSON.stringify({
        page: initialData.page,
        limit,
        search: initialSearch || undefined,
      }),
    [filters, initialData.page, limit, initialSearch],
  );

  const { data, isLoading, isFetching } = usePublicCourses(
    filters,
    isInitialQuery ? initialData : undefined,
  );

  const courses = data?.courses ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  return (
    <div className="space-y-6">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setAppliedSearch(search.trim());
        }}
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search courses..."
            className="pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={isFetching}>
          Search
        </Button>
      </form>

      <div
        className={
          isFetching && !isLoading ? "opacity-60 transition-opacity" : ""
        }
      >
        {isLoading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Card key={i}>
                <CardHeader>
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                </CardHeader>
                <CardContent className="space-y-2">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-6 w-1/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : courses.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              No courses match your search.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <Card
                key={course.id}
                className="flex flex-col transition-shadow hover:shadow-md"
              >
                <CardHeader>
                  <CardTitle className="line-clamp-1">{course.title}</CardTitle>
                  <CardDescription className="line-clamp-3">
                    {course.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="mt-auto space-y-3">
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
                  <p className="text-xl font-semibold">
                    {course.price > 0 ? `$${course.price.toFixed(2)}` : "Free"}
                  </p>
                </CardContent>
                <CardFooter>
                  <Button
                    className="w-full"
                    render={<Link href={`${detailsBasePath}/${course.id}`} />}
                  >
                    View course
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between border-t pt-4">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isFetching}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isFetching}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
