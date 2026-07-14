"use client";

import { useRouter } from "next/navigation";
import { CheckCircle2, GraduationCap, Loader2, Lock } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import {
  useCheckout,
  useCurrentUser,
  useEnroll,
  useMyEnrollments,
  type MyEnrollmentsResponse,
} from "@/hooks/use-enrollments";

interface CourseEnrollButtonProps {
  courseId: string;
  price: number;
  initialEnrollments?: MyEnrollmentsResponse;
}

type EnrollmentStatus =
  | "active"
  | "completed"
  | "pending_payment"
  | "pending"
  | "cancelled"
  | "rejected"
  | null;

export function CourseEnrollButton({
  courseId,
  price,
  initialEnrollments,
}: CourseEnrollButtonProps) {
  const router = useRouter();
  const user = useCurrentUser();
  const enroll = useEnroll();
  const checkout = useCheckout();
  const enrollments = useMyEnrollments(initialEnrollments);

  const status: EnrollmentStatus =
    (enrollments.data?.enrollments.find((e) => e.courseId === courseId)
      ?.status as EnrollmentStatus) ?? null;

  async function handleEnroll() {
    try {
      if (price > 0) {
        await checkout.mutateAsync(courseId);
        return;
      }
      await enroll.mutateAsync(courseId);
      router.refresh();
    } catch {
      /* error toast handled in hook */
    }
  }

  if (user?.role === "admin" || user?.role === "superadmin") {
    return (
      <Button variant="outline" className="w-full" disabled>
        Admin preview only
      </Button>
    );
  }

  if (status === "active" || status === "completed") {
    return (
      <Button className="w-full" render={<a href="/my-courses" />}>
        <CheckCircle2 className="mr-1.5 size-4" />
        Continue learning
      </Button>
    );
  }

  if (status === "pending") {
    return (
      <Button variant="outline" className="w-full" disabled>
        Awaiting approval
      </Button>
    );
  }

  if (status === "pending_payment") {
    return (
      <Button
        className="w-full"
        onClick={handleEnroll}
        disabled={checkout.isPending}
      >
        {checkout.isPending ? (
          <Loader2 className="mr-1.5 size-4 animate-spin" />
        ) : (
          <Lock className="mr-1.5 size-4" />
        )}
        Complete payment
      </Button>
    );
  }

  const isPaid = price > 0;
  const isPending = isPaid ? checkout.isPending : enroll.isPending;
  const label = isPaid ? `Enroll for $${price.toFixed(2)}` : "Enroll for free";

  return (
    <Button className="w-full" onClick={handleEnroll} disabled={isPending}>
      {isPending ? (
        <Loader2 className="mr-1.5 size-4 animate-spin" />
      ) : isPaid ? (
        <Lock className="mr-1.5 size-4" />
      ) : (
        <GraduationCap className="mr-1.5 size-4" />
      )}
      {label}
    </Button>
  );
}
