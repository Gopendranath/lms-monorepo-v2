import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";

export interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  published: boolean;
  archived: boolean;
  createdAt: string;
  author: { id: string; name: string; email: string };
  _count: { sections: number; enrollments: number };
}

export interface PaginatedResult<T> {
  courses: T[];
  total: number;
}

export interface CourseFilters {
  page: number;
  limit: number;
  published?: string;
  search?: string;
}

export function useCourses(
  filters: CourseFilters,
  initialData?: PaginatedResult<Course>,
) {
  return useQuery({
    queryKey: queryKeys.courses.list(filters),
    queryFn: () =>
      api("/admin/courses").get<PaginatedResult<Course>>({
        page: filters.page,
        limit: filters.limit,
        published:
          filters.published === "all" || !filters.published
            ? undefined
            : filters.published === "published"
              ? "true"
              : "false",
        search: filters.search || undefined,
      }),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
    initialData,
  });
}

function prefetchCoursesPage(
  queryClient: ReturnType<typeof useQueryClient>,
  filters: CourseFilters,
  page: number,
  totalPages: number,
) {
  if (page < 1 || page > totalPages) return;
  queryClient.prefetchQuery({
    queryKey: queryKeys.courses.list({ ...filters, page }),
    queryFn: () =>
      api("/admin/courses").get<PaginatedResult<Course>>({
        page,
        limit: filters.limit,
        published:
          filters.published === "all" || !filters.published
            ? undefined
            : filters.published === "published"
              ? "true"
              : "false",
        search: filters.search || undefined,
      }),
    staleTime: 5 * 60 * 1000,
  });
}

export function usePrefetchCourses(filters: CourseFilters, totalPages: number) {
  const queryClient = useQueryClient();

  useEffect(() => {
    prefetchCoursesPage(queryClient, filters, filters.page - 1, totalPages);
    prefetchCoursesPage(queryClient, filters, filters.page + 1, totalPages);
  }, [queryClient, filters, totalPages]);
}

export function useTogglePublish() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      courseId,
      published,
    }: {
      courseId: string;
      published: boolean;
    }) => {
      if (published) {
        return api(`/admin/courses/${courseId}/archive`).post();
      }
      return api(`/admin/courses/${courseId}/publish`).post();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) =>
      api(`/admin/courses/${courseId}`).delete(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      toast.success("Course deleted");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}
