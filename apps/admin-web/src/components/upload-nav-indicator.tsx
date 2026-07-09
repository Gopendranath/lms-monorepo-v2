"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Film, Loader2, XCircle } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lms/ui/components/popover";
import { Progress } from "@lms/ui/components/progress";
import { Separator } from "@lms/ui/components/separator";
import {
  useUploadStore,
  isActive,
  type UploadTask,
} from "@/stores/upload-store";

function summarize(tasks: UploadTask[]) {
  let uploading = 0;
  let processing = 0;
  let done = 0;
  let error = 0;
  for (const t of tasks) {
    if (t.status === "uploading" || t.status === "queued") uploading++;
    else if (t.status === "processing") processing++;
    else if (t.status === "done") done++;
    else if (t.status === "error") error++;
  }
  return { uploading, processing, done, error, active: uploading + processing };
}

export function UploadNavIndicator() {
  const tasks = useUploadStore((s) => s.tasks);
  const removeTask = useUploadStore((s) => s.removeTask);
  const router = useRouter();

  const all = useMemo(() => {
    return Object.values(tasks).sort((a, b) => b.startedAt - a.startedAt);
  }, [tasks]);

  const { uploading, processing, done, error, active } = useMemo(
    () => summarize(all),
    [all],
  );

  const primary = all.find((t) => isActive(t.status));
  const targetHref = primary
    ? `/courses/${primary.courseId}/sections/${primary.sectionId}/add`
    : null;

  if (all.length === 0) return null;

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="relative gap-2"
            onClick={() => {
              if (targetHref) router.push(targetHref);
            }}
            aria-label="Open upload manager"
          >
            <Film className="size-4" />
            <span className="hidden sm:inline">Uploads</span>
            {active > 0 ? (
              <Badge
                variant="default"
                className="ml-1 h-5 min-w-5 justify-center rounded-full px-1.5 text-xs"
              >
                {active}
              </Badge>
            ) : (
              <Badge
                variant="secondary"
                className="ml-1 h-5 min-w-5 justify-center rounded-full px-1.5 text-xs"
              >
                {all.length}
              </Badge>
            )}
          </Button>
        }
      />
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2">
          <div className="text-sm font-medium">Uploads</div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {uploading > 0 && <span>{uploading} uploading</span>}
            {processing > 0 && <span>{processing} processing</span>}
            {done > 0 && <span>{done} done</span>}
            {error > 0 && (
              <span className="text-destructive">{error} error</span>
            )}
          </div>
        </div>
        <Separator />
        <div className="max-h-80 overflow-auto">
          {all.slice(0, 8).map((t) => (
            <UploadRow
              key={t.id}
              task={t}
              onDismiss={() => removeTask(t.id)}
              onOpen={() => {
                if (isActive(t.status)) {
                  router.push(
                    `/courses/${t.courseId}/sections/${t.sectionId}/add`,
                  );
                }
              }}
            />
          ))}
          {all.length > 8 && (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              +{all.length - 8} more
            </div>
          )}
        </div>
        {targetHref && (
          <>
            <Separator />
            <div className="p-2">
              <Link
                href={targetHref}
                className="block w-full rounded-md bg-primary px-3 py-2 text-center text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                Open active upload
              </Link>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

function UploadRow({
  task,
  onDismiss,
  onOpen,
}: {
  task: UploadTask;
  onDismiss: () => void;
  onOpen: () => void;
}) {
  const active = isActive(task.status);
  const overall =
    task.status === "uploading"
      ? Math.round(task.uploadProgress * 0.7)
      : task.status === "processing"
        ? 70 + Math.round((task.processingProgress / 100) * 30)
        : task.status === "done"
          ? 100
          : 0;
  return (
    <div className="flex items-center gap-2 border-b px-3 py-2 last:border-b-0">
      <StatusIcon status={task.status} />
      <div className="min-w-0 flex-1 space-y-1">
        <button
          type="button"
          className="block w-full truncate text-left text-sm font-medium hover:underline"
          onClick={onOpen}
          disabled={!active}
        >
          {task.filename}
        </button>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="capitalize">{task.status}</span>
          {(active || task.status === "done") && (
            <Progress value={overall} className="h-1.5 flex-1" />
          )}
        </div>
      </div>
      {!active && (
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onDismiss}
          aria-label="Dismiss"
        >
          <XCircle className="size-4 text-muted-foreground" />
        </Button>
      )}
    </div>
  );
}

function StatusIcon({ status }: { status: UploadTask["status"] }) {
  if (
    status === "uploading" ||
    status === "processing" ||
    status === "queued"
  ) {
    return <Loader2 className="size-4 animate-spin text-primary" />;
  }
  if (status === "done") {
    return <CheckCircle2 className="size-4 text-emerald-500" />;
  }
  if (status === "error" || status === "cancelled") {
    return <XCircle className="size-4 text-destructive" />;
  }
  return null;
}
