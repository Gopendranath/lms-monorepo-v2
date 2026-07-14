"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@lms/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@lms/ui/components/dialog";
import { useCheckoutStatus } from "@/hooks/use-enrollments";

interface CheckoutSuccessModalProps {
  sessionId: string;
}

// After this many seconds of polling without `active`, assume the user
// either gave up on the UPI app or the webhook never reached us. Surface
// a recovery path instead of spinning the spinner forever.
const STUCK_AFTER_MS = 90_000;

// Reasons the user could trigger a close that we explicitly want to block.
// Any other reason (e.g. imperative close from our own button) is allowed.
const BLOCKED_CLOSE_REASONS = new Set(["escape-key", "outside-press"]);

export function CheckoutSuccessModal({ sessionId }: CheckoutSuccessModalProps) {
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
      router.replace("/my-courses");
      return;
    }
    status.refetch();
  }

  // The modal cannot be cancelled. Block every user-initiated close
  // (escape, backdrop click) and expose no close button — the only exit
  // is the explicit primary action button below.
  function handleOpenChange(
    _open: boolean,
    details: { reason: string; cancel: () => void },
  ) {
    if (BLOCKED_CLOSE_REASONS.has(details.reason)) {
      details.cancel();
    }
  }

  return (
    <Dialog open onOpenChange={handleOpenChange} disablePointerDismissal>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <div className="flex flex-col items-center gap-3 text-center">
          <div
            className={
              isActive
                ? "flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400"
                : isExpired || status.isError
                  ? "flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400"
                  : "flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground"
            }
          >
            {isActive ? (
              <CheckCircle2 className="size-6" />
            ) : isExpired || status.isError ? (
              <AlertTriangle className="size-6" />
            ) : (
              <Loader2 className="size-6 animate-spin" />
            )}
          </div>
          <DialogTitle className="text-xl">
            {isActive
              ? "Payment confirmed"
              : isExpired
                ? "Checkout session expired"
                : status.isError
                  ? "Couldn’t reach Stripe"
                  : "Finalizing your enrollment"}
          </DialogTitle>
          <DialogDescription className="text-center">
            {isActive ? (
              "Your enrollment is active. You're all set to start learning."
            ) : isExpired ? (
              "This checkout session expired before payment completed. If you were charged, please contact support."
            ) : status.isError ? (
              <>
                We couldn&apos;t reach Stripe to confirm this payment. Check
                your network and try again, or look for a receipt email from
                Stripe.
              </>
            ) : isStuck ? (
              <>
                Still waiting on your bank or UPI app. Once you approve the
                payment there, this dialog will update automatically. Your
                course will be unlocked within a minute of payment.
              </>
            ) : (
              "Confirming your payment with Stripe…"
            )}
          </DialogDescription>
          {status.isError && status.error ? (
            <p className="text-xs text-muted-foreground" data-tick={tick}>
              {status.error.message}
            </p>
          ) : null}
        </div>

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
      </DialogContent>
    </Dialog>
  );
}
