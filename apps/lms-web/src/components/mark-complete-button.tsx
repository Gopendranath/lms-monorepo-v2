"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@lms/ui/components/button";
import { useUpdateProgress } from "@/hooks/use-progress";

interface MarkCompleteButtonProps {
  contentId: string;
  completed: boolean;
  completedAt: string | null;
  /** Optional label for non-default cases. */
  label?: string;
}

/**
 * Mark / unmark a content as complete. Calls the LMS progress
 * endpoint, which also recomputes the course-level enrollment
 * percentage. The page is router-refreshed so the sidebar check
 * marks and progress bar update without a manual reload.
 */
export function MarkCompleteButton({
  contentId,
  completed,
  completedAt,
  label,
}: MarkCompleteButtonProps) {
  const router = useRouter();
  const update = useUpdateProgress(contentId);
  const [busy, setBusy] = useState(false);

  const handle = async (next: boolean) => {
    setBusy(true);
    try {
      await update.mutateAsync({ completed: next });
      router.refresh();
      toast.success(next ? "Marked as complete" : "Marked as incomplete");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to update";
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const spinner = busy || update.isPending;
  const dateLabel = completedAt
    ? new Date(completedAt).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;

  if (completed) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="size-3.5" />
          Completed
        </div>
        {dateLabel ? (
          <span className="text-xs text-muted-foreground">{dateLabel}</span>
        ) : null}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={spinner}
          onClick={() => handle(false)}
        >
          {spinner ? (
            <Loader2 className="mr-1 size-3 animate-spin" />
          ) : (
            <RotateCcw className="mr-1 size-3" />
          )}
          {label ?? "Mark incomplete"}
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      size="sm"
      disabled={spinner}
      onClick={() => handle(true)}
    >
      {spinner ? (
        <Loader2 className="mr-1.5 size-3 animate-spin" />
      ) : (
        <Check className="mr-1.5 size-3" />
      )}
      {label ?? "Mark as complete"}
    </Button>
  );
}
