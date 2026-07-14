"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@lms/ui/components/button";
import { useCheckoutStatus } from "@/hooks/use-enrollments";

interface CheckoutSuccessViewProps {
  sessionId: string;
}

// After this many seconds of polling without `active`, assume the user
// either gave up on the UPI app or the webhook never reached us. Surface
// a recovery path instead of spinning the spinner forever.
const STUCK_AFTER_MS = 90_000;

export function CheckoutSuccessView({ sessionId }: CheckoutSuccessViewProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const status = useCheckoutStatus(sessionId);
  const [pollStartedAt] = useState(() => Date.now());
  const [tick, setTick] = useState(0);
  const lastActiveRef = useRef(false);

  useEffect(() => {
    const isActive = status.data?.status === "active";
    if (isActive && !lastActiveRef.current) {
      lastActiveRef.current = true;
      // Invalidate the cached enrollments so any open page (course detail,
      // dashboard, my-courses) re-reads with the new active enrollment.
      queryClient.invalidateQueries({ queryKey: ["enrollments", "me"] });
      toast.success("You're enrolled — happy learning!");
      router.refresh();
    }
  }, [status.data?.status, router, queryClient]);

  // Re-render once a second so the "stuck" countdown updates without
  // waiting for the next poll to land.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const isActive = status.data?.status === "active";
  const isExpired = status.data?.status === "expired";
  const elapsedMs = Date.now() - pollStartedAt;
  const isStuck = !isActive && !isExpired && elapsedMs > STUCK_AFTER_MS;

  function handlePrimary() {
    if (isActive) {
      router.push("/my-courses");
      return;
    }
    status.refetch();
  }

  return (
    <div className="space-y-4">
      {isActive ? (
        <p className="text-center text-sm text-emerald-600 dark:text-emerald-400">
          Payment confirmed. Your enrollment is active.
        </p>
      ) : isExpired ? (
        <div className="flex flex-col items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="size-4" />
          <p>
            This checkout session expired before payment completed. If you were
            charged, please contact support.
          </p>
        </div>
      ) : status.isError ? (
        <div className="flex flex-col items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="size-4" />
          <p>
            We couldn&apos;t reach Stripe to confirm this payment. Check your
            network and try again, or look for a receipt email from Stripe.
          </p>
          {status.error ? (
            <p className="text-xs opacity-75">{status.error.message}</p>
          ) : null}
        </div>
      ) : isStuck ? (
        <div className="flex flex-col items-center gap-2 rounded-md border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <AlertTriangle className="size-4" />
          <p>
            Still waiting on your bank / UPI app. Once you approve the payment
            there, this page will update automatically. You can also close this
            tab and check your email for a Stripe receipt — your course will be
            unlocked within a minute of payment.
          </p>
        </div>
      ) : (
        <p
          className="flex items-center justify-center gap-2 text-center text-sm text-muted-foreground"
          data-tick={tick}
        >
          <Loader2 className="size-3.5 animate-spin" />
          Confirming your payment with Stripe…
        </p>
      )}

      <Button
        className="w-full"
        onClick={handlePrimary}
        disabled={!isActive && !status.isError && !isStuck}
      >
        {isActive ? (
          <>
            <CheckCircle2 className="mr-1.5 size-4" />
            Go to my courses
          </>
        ) : status.isError ? (
          <>
            <RefreshCw className="mr-1.5 size-4" />
            Check again
          </>
        ) : isStuck ? (
          <>
            <RefreshCw className="mr-1.5 size-4" />
            I&apos;ve completed payment — check again
          </>
        ) : (
          <>
            <Loader2 className="mr-1.5 size-4 animate-spin" />
            Waiting for confirmation…
          </>
        )}
      </Button>

      <Button
        variant="ghost"
        className="w-full"
        render={<Link href="/courses" />}
      >
        Browse more courses
      </Button>
    </div>
  );
}
