"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus, Search } from "lucide-react";
import { Skeleton } from "@lms/ui/components/skeleton";
import { cn } from "@lms/ui/lib/utils";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lms/ui/components/select";
import { Card, CardContent } from "@lms/ui/components/card";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { CourseForm } from "@/components/course-form";
import {
  useCourses,
  useCreateCourse,
  useTogglePublish,
  useDeleteCourse,
  usePrefetchCourses,
  type CourseFilters,
  type PaginatedResult,
  type Course,
  type CreateCourseInput,
} from "@/hooks/use-courses";

interface CoursesClientProps {
  initialFilters: CourseFilters;
  initialData: PaginatedResult<Course>;
}

export function CoursesClient({
  initialFilters,
  initialData,
}: CoursesClientProps) {
  const router = useRouter();
  const [page, setPage] = useState(initialFilters.page);
  const [search, setSearch] = useState(initialFilters.search ?? "");
  const [publishedFilter, setPublishedFilter] = useState(
    initialFilters.published ?? "all",
  );
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const limit = initialFilters.limit;

  const filters = useMemo(
    () => ({ page, limit, published: publishedFilter, search }),
    [page, publishedFilter, search, limit],
  );

  // Only hydrate the initial query key with server data. When filters change,
  // let TanStack Query fetch fresh data instead of reusing stale initial data.
  const isInitialQuery = useMemo(
    () => JSON.stringify(filters) === JSON.stringify(initialFilters),
    [filters, initialFilters],
  );

  const { data, isLoading, isFetching } = useCourses(
    filters,
    isInitialQuery ? initialData : undefined,
  );
  const createCourse = useCreateCourse();
  const togglePublish = useTogglePublish();
  const deleteCourse = useDeleteCourse();

  const courses = data?.courses ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / limit);

  usePrefetchCourses(filters, totalPages);

  function handleSearch() {
    setPage(1);
  }

  function openCreate() {
    setFormOpen(true);
  }

  async function handleCreate(data: CreateCourseInput) {
    const created = await createCourse.mutateAsync(data);
    setFormOpen(false);
    router.push(`/courses/${created.id}`);
  }

  async function handleDelete() {
    if (!deleteId) return;
    await deleteCourse.mutateAsync(deleteId);
    setDeleteId(null);
  }

  return (
    <div>
      <PageHeader title="Courses" description={`${total} total courses`}>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Add Course
        </Button>
      </PageHeader>

      <div className="mb-4 flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search courses..."
            className="pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          />
        </div>
        <Select
          value={publishedFilter}
          onValueChange={(v) => {
            setPublishedFilter(v ?? "");
            setPage(1);
          }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="All status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All status</SelectItem>
            <SelectItem value="published">Published</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="relative space-y-3">
        {isFetching && !isLoading && (
          <div className="absolute inset-x-0 -top-3 z-10 flex items-center justify-center gap-2 py-1">
            <Loader2 className="size-3 animate-spin text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Refreshing...</span>
          </div>
        )}

        {isLoading &&
          Array.from({ length: 5 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="flex items-center justify-between py-4">
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-5 w-20" />
                  </div>
                  <Skeleton className="h-4 w-96" />
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-3 w-16" />
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="h-9 w-20" />
                  <Skeleton className="h-9 w-16" />
                </div>
              </CardContent>
            </Card>
          ))}

        {!isLoading && courses.length === 0 && (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No courses found.
            </CardContent>
          </Card>
        )}

        {!isLoading && courses.length > 0 && (
          <div
            className={cn(
              "space-y-3",
              isFetching && "opacity-60 transition-opacity",
            )}
          >
            {courses.map((course) => (
              <Card key={course.id}>
                <CardContent className="flex items-center justify-between py-4">
                  <div
                    className="flex-1 cursor-pointer"
                    onClick={() => router.push(`/courses/${course.id}`)}
                  >
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold hover:underline">
                        {course.title}
                      </h3>
                      <StatusBadge
                        status={
                          course.published
                            ? "published"
                            : course.archived
                              ? "archived"
                              : "draft"
                        }
                      />
                    </div>
                    <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">
                      {course.description}
                    </p>
                    <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
                      <span>By {course.author.name}</span>
                      <span>${course.price.toFixed(2)}</span>
                      <span>{course._count.sections} sections</span>
                      <span>{course._count.enrollments} enrollments</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => router.push(`/courses/${course.id}`)}
                    >
                      Open
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={togglePublish.isPending}
                      onClick={() =>
                        togglePublish.mutate({
                          courseId: course.id,
                          published: course.published,
                        })
                      }
                    >
                      {course.published ? "Archive" : "Publish"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => setDeleteId(course.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <CourseForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleCreate}
        isPending={createCourse.isPending}
      />

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete Course"
        description="Are you sure you want to delete this course? This action cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </div>
  );
}
