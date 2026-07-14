"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { authClient } from "@/lib/auth-client";

export type UserRole = "superadmin" | "admin" | "maintainer" | "user" | null;

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  role: UserRole;
}

function normalizeRole(role: unknown): UserRole {
  if (
    role === "superadmin" ||
    role === "admin" ||
    role === "maintainer" ||
    role === "user"
  ) {
    return role;
  }
  return null;
}

export function useCurrentUser(): CurrentUser | null {
  const { data } = authClient.useSession();
  const user = data?.user as
    (CurrentUser & { role?: string | null }) | undefined;
  if (!user) return null;
  return { ...user, role: normalizeRole(user.role) };
}

export function useMyEnrollments(initialData?: MyEnrollmentsResponse) {
  return useQuery({
    queryKey: ["enrollments", "me"] as const,
    queryFn: () => api("/lms/enrollments/me").get<MyEnrollmentsResponse>(),
    // Treat as stale immediately so any page mount refetches. The
    // initialData seed keeps the first render instant, and the refetch
    // picks up webhook-driven status transitions (e.g. UPI capture).
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    // Keep polling even when the tab is backgrounded so the dashboard /
    // course detail page updates the moment a webhook lands, regardless
    // of whether the user is currently looking at the tab.
    refetchIntervalInBackground: true,
    // While any enrollment is `pending_payment` we keep polling so the
    // dashboard / course detail page updates as soon as Stripe finalises
    // the payment. Polling stops once everything is `active` or
    // `completed`, so this is self-throttling.
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 5000;
      const hasPending = data.enrollments.some(
        (e) => e.status === "pending_payment",
      );
      if (!hasPending) return false;
      return 5000;
    },
    initialData,
  });
}

export interface MyEnrollment {
  id: string;
  status: string;
  progress: number;
  enrolledAt: string;
  completedAt: string | null;
  courseId: string;
  course: {
    id: string;
    title: string;
    description: string;
    thumbnail: string | null;
    coverImage: string | null;
    price: number;
    author: { id: string; name: string; image: string | null };
  };
}

export interface MyEnrollmentsResponse {
  enrollments: MyEnrollment[];
  total: number;
  page: number;
  limit: number;
}

export function useEnroll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) =>
      api("/lms/enrollments/enroll").post<MyEnrollment>({ courseId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments", "me"] });
      toast.success("Enrolled successfully");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to enroll");
    },
  });
}

export function useUnenroll() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (courseId: string) =>
      api("/lms/enrollments/unenroll").post<{
        id: string;
        courseId: string;
      }>({ courseId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["enrollments", "me"] });
      toast.success("Unenrolled from course");
    },
    onError: (err: Error) => {
      toast.error(err.message || "Failed to unenroll");
    },
  });
}

export interface CheckoutResult {
  url: string;
  sessionId: string;
  paymentId: string;
}

export function useCheckout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (courseId: string) => {
      const result = await api("/lms/payments/checkout").post<CheckoutResult>({
        courseId,
      });
      if (!result?.url) {
        throw new ApiError("Checkout session missing redirect URL", 502);
      }
      return result;
    },
    onSuccess: (result) => {
      window.location.href = result.url;
    },
    onError: (err: Error) => {
      // 409 from the server means the user is already enrolled (the
      // webhook updated the DB to `active` but the client's cache was
      // still on `pending_payment`). Force a refetch so the UI flips to
      // "Continue learning" instead of leaving the user stuck.
      if (err instanceof ApiError && err.status === 409) {
        queryClient.invalidateQueries({ queryKey: ["enrollments", "me"] });
        toast.success("You're already enrolled — refreshing your dashboard.");
        router.refresh();
        return;
      }
      toast.error(err.message || "Failed to start checkout");
      router.refresh();
    },
  });
}

export interface CheckoutStatus {
  status: "active" | "pending_payment" | "expired";
  courseId: string;
  enrollmentId: string | null;
}

export function useCheckoutStatus(sessionId: string | null) {
  return useQuery({
    queryKey: ["checkout", "status", sessionId] as const,
    enabled: Boolean(sessionId),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) return 2000;
      if (data.status === "active" || data.status === "expired") return false;
      return 2000;
    },
    queryFn: () =>
      api("/lms/payments/checkout/status").get<CheckoutStatus>({
        session_id: sessionId ?? undefined,
      }),
  });
}
