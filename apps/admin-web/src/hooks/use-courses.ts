import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";

export interface Course {
  id: string;
  title: string;
  description: string;
  coverImage: string | null;
  thumbnail: string | null;
  price: number;
  published: boolean;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  author: { id: string; name: string; email: string };
  _count: { sections: number; enrollments: number };
}

export interface CourseDetail extends Course {
  authorId: string;
  sections: Section[];
}

export interface Section {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  order: number;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { contents: number };
  contents?: Array<{
    id: string;
    title: string;
    type: string;
    order: number;
    createdAt: string;
  }>;
}

export interface PaginatedResult<T> {
  courses: T[];
  total: number;
}

export interface PaginatedSections {
  sections: Section[];
  total: number;
  page: number;
  limit: number;
}

export interface CourseFilters {
  page: number;
  limit: number;
  published?: string;
  search?: string;
}

export interface CreateCourseInput {
  title: string;
  description: string;
  coverImage?: string;
  thumbnail?: string;
  price?: number;
}

export interface UpdateCourseInput {
  title?: string;
  description?: string;
  coverImage?: string | null;
  thumbnail?: string | null;
  price?: number;
  published?: boolean;
  archived?: boolean;
}

export interface CreateSectionInput {
  title: string;
  description?: string;
  order?: number;
  isPublic?: boolean;
}

export interface UpdateSectionInput {
  title?: string;
  description?: string | null;
  order?: number;
  isPublic?: boolean;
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

export function useCourse(
  courseId: string | undefined,
  initialData?: CourseDetail,
) {
  return useQuery({
    queryKey: queryKeys.courses.detail(courseId ?? ""),
    queryFn: () => api(`/admin/courses/${courseId}`).get<CourseDetail>(),
    staleTime: 5 * 60 * 1000,
    initialData,
    enabled: Boolean(courseId),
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

export function useCreateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCourseInput) =>
      api("/admin/courses").post<Course>(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      toast.success("Course created");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useUpdateCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      courseId,
      data,
    }: {
      courseId: string;
      data: UpdateCourseInput;
    }) => api(`/admin/courses/${courseId}`).patch<Course>(data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.courses.detail(variables.courseId),
      });
      toast.success("Course updated");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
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

export const sectionQueryKeys = {
  all: (courseId: string) => ["courses", courseId, "sections"] as const,
  list: (courseId: string) =>
    ["courses", courseId, "sections", "list"] as const,
};

export function useSections(
  courseId: string | undefined,
  initialData?: PaginatedSections,
) {
  return useQuery({
    queryKey: courseId
      ? sectionQueryKeys.list(courseId)
      : ["sections", "disabled"],
    queryFn: () =>
      api(`/admin/courses/${courseId}/sections`).get<PaginatedSections>(),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
    initialData,
    enabled: Boolean(courseId),
  });
}

export function useSection(
  courseId: string | undefined,
  sectionId: string | undefined,
  initialData?: Section,
) {
  return useQuery({
    queryKey: queryKeys.sections.detail(courseId ?? "", sectionId ?? ""),
    queryFn: () =>
      api(`/admin/courses/${courseId}/sections/${sectionId}`).get<Section>(),
    staleTime: 5 * 60 * 1000,
    initialData,
    enabled: Boolean(courseId && sectionId),
  });
}

export function useCreateSection(courseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSectionInput) =>
      api(`/admin/courses/${courseId}/sections`).post<Section>(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: sectionQueryKeys.all(courseId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.courses.detail(courseId),
      });
      toast.success("Section created");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useUpdateSection(courseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      sectionId,
      data,
    }: {
      sectionId: string;
      data: UpdateSectionInput;
    }) =>
      api(`/admin/courses/${courseId}/sections/${sectionId}`).patch<Section>(
        data,
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: sectionQueryKeys.all(courseId),
      });
      toast.success("Section updated");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteSection(courseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sectionId: string) =>
      api(`/admin/courses/${courseId}/sections/${sectionId}`).delete(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: sectionQueryKeys.all(courseId),
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.courses.all });
      queryClient.invalidateQueries({
        queryKey: queryKeys.courses.detail(courseId),
      });
      toast.success("Section deleted");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}
