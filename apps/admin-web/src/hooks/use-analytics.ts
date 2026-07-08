import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { queryKeys } from "./query-keys";

interface Analytics {
  totalUsers: number;
  activeCourses: number;
  totalEnrollments: number;
  revenue: number;
  newUsersThisMonth: number;
  newCoursesThisWeek: number;
  completionRate: number;
  activeStudents: number;
}

export function useAnalytics() {
  return useQuery({
    queryKey: queryKeys.analytics.overview(),
    queryFn: () => api("/admin/analytics/overview").get<Analytics>(),
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev,
  });
}
