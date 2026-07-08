import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";

export interface Enrollment {
  id: string;
  status: string;
  progress: number;
  enrolledAt: string;
  completedAt: string | null;
  user: { id: string; name: string; email: string };
  course: { id: string; title: string };
}

export interface PaginatedResult<T> {
  enrollments: T[];
  total: number;
}

export interface EnrollmentFilters {
  page: number;
  limit: number;
  status?: string;
}

export function useEnrollments(
  filters: EnrollmentFilters,
  initialData?: PaginatedResult<Enrollment>,
) {
  return useQuery({
    queryKey: queryKeys.enrollments.list(filters),
    queryFn: () =>
      api("/admin/enrollments").get<PaginatedResult<Enrollment>>({
        page: filters.page,
        limit: filters.limit,
        status:
          filters.status === "all" || !filters.status
            ? undefined
            : filters.status,
      }),
    staleTime: 5 * 60 * 1000,
    placeholderData: (prev) => prev,
    initialData,
  });
}

function prefetchEnrollmentsPage(
  queryClient: ReturnType<typeof useQueryClient>,
  filters: EnrollmentFilters,
  page: number,
  totalPages: number,
) {
  if (page < 1 || page > totalPages) return;
  queryClient.prefetchQuery({
    queryKey: queryKeys.enrollments.list({ ...filters, page }),
    queryFn: () =>
      api("/admin/enrollments").get<PaginatedResult<Enrollment>>({
        page,
        limit: filters.limit,
        status:
          filters.status === "all" || !filters.status
            ? undefined
            : filters.status,
      }),
    staleTime: 5 * 60 * 1000,
  });
}

export function usePrefetchEnrollments(
  filters: EnrollmentFilters,
  totalPages: number,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    prefetchEnrollmentsPage(queryClient, filters, filters.page - 1, totalPages);
    prefetchEnrollmentsPage(queryClient, filters, filters.page + 1, totalPages);
  }, [queryClient, filters, totalPages]);
}

export function useUpdateEnrollmentStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      enrollmentId,
      status,
    }: {
      enrollmentId: string;
      status: string;
    }) => api(`/admin/enrollments/${enrollmentId}/approve`).patch({ status }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
      toast.success(`Enrollment ${variables.status}`);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}

export function useDeleteEnrollment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (enrollmentId: string) =>
      api(`/admin/enrollments/${enrollmentId}`).delete(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.enrollments.all });
      toast.success("Enrollment deleted");
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });
}
