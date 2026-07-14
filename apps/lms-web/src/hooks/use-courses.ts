import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { PaginatedPublishedCourses } from "@/lib/types";

export interface PublicCourseFilters {
  page: number;
  limit: number;
  search?: string;
}

export function usePublicCourses(
  filters: PublicCourseFilters,
  initialData?: PaginatedPublishedCourses,
) {
  return useQuery({
    queryKey: ["public-courses", "list", filters] as const,
    queryFn: () =>
      api("/lms/courses").get<PaginatedPublishedCourses>({
        page: filters.page,
        limit: filters.limit,
        search: filters.search || undefined,
      }),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
    initialData,
  });
}
