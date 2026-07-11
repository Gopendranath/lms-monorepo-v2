"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  File as FileIcon,
  FileText,
  Film,
  ListChecks,
  Loader2,
  Paperclip,
  Pause,
  Trash2,
  Trophy,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import { Progress } from "@lms/ui/components/progress";
import { Card, CardContent } from "@lms/ui/components/card";
import { cn } from "@lms/ui/lib/utils";
import { PageHeader } from "@/components/page-header";
import { useUploadManager } from "@/hooks/use-upload-manager";
import {
  useUploadStore,
  isActive,
  type UploadTask,
} from "@/stores/upload-store";
import { api } from "@/lib/api";
import { useFileUpload } from "@/hooks/use-uploads";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { queryKeys } from "@/hooks/query-keys";
import {
  buildInitialFormState,
  buildPayload,
  ContentFormBody,
  resolveQuizUrl,
  useContentFormState,
  type FormState,
} from "@/components/content-form";
import { toast } from "sonner";
import type { ContentType } from "@/hooks/use-contents";

interface AddContentClientProps {
  courseId: string;
  sectionId: string;
  sectionTitle: string;
}

const typeMeta: Record<
  ContentType,
  { label: string; icon: React.ReactNode; description: string }
> = {
  Video: {
    label: "Video",
    icon: <Film className="size-5" />,
    description:
      "Upload one or more videos in parallel. HLS playlist auto-generated.",
  },
  Text: {
    label: "Text",
    icon: <FileText className="size-5" />,
    description: "A markdown-based reading that learners view in-browser.",
  },
  Quiz: {
    label: "Quiz",
    icon: <ListChecks className="size-5" />,
    description: "JSON-defined quiz with auto-scoring and attempt limits.",
  },
  Capstone: {
    label: "Capstone",
    icon: <Trophy className="size-5" />,
    description: "Project with a markdown spec and downloadable attachments.",
  },
  Supplementary: {
    label: "Supplementary",
    icon: <Paperclip className="size-5" />,
    description: "Extra files (PDFs, docs, images) to support the section.",
  },
  Other: {
    label: "Other",
    icon: <FileIcon className="size-5" />,
    description: "Any other file type that doesn't fit the categories above.",
  },
};

const typeOrder: ContentType[] = [
  "Video",
  "Text",
  "Quiz",
  "Capstone",
  "Supplementary",
  "Other",
];

export function AddContentClient({
  courseId,
  sectionId,
  sectionTitle,
}: AddContentClientProps) {
  const [pickedType, setPickedType] = useState<ContentType | null>(null);
  const manager = useUploadManager();

  return (
    <div className="space-y-6">
      {pickedType === null ? (
        <TypePickerView sectionTitle={sectionTitle} onSelect={setPickedType} />
      ) : (
        <ConfigureView
          courseId={courseId}
          sectionId={sectionId}
          sectionTitle={sectionTitle}
          type={pickedType}
          manager={manager}
          onBack={() => setPickedType(null)}
        />
      )}

      <UploadsPanel
        courseId={courseId}
        sectionId={sectionId}
        manager={manager}
      />
    </div>
  );
}

function TypePickerView({
  sectionTitle,
  onSelect,
}: {
  sectionTitle: string;
  onSelect: (type: ContentType) => void;
}) {
  return (
    <>
      <PageHeader
        title="Add Content"
        description={`Adding to "${sectionTitle}" — choose a content type to get started.`}
      />
      <StepIndicator step={1} totalSteps={2} label="Choose a content type" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {typeOrder.map((type) => (
          <TypeCard key={type} type={type} onClick={() => onSelect(type)} />
        ))}
      </div>
    </>
  );
}

interface ConfigureViewProps {
  courseId: string;
  sectionId: string;
  sectionTitle: string;
  type: ContentType;
  manager: ReturnType<typeof useUploadManager>;
  onBack: () => void;
}

function ConfigureView({
  courseId,
  sectionId,
  sectionTitle,
  type,
  manager,
  onBack,
}: ConfigureViewProps) {
  return (
    <>
      <PageHeader
        title={`Add ${typeMeta[type].label} Content`}
        description={`Adding to "${sectionTitle}"`}
      >
        <Button variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="mr-1 size-4" />
          Choose different type
        </Button>
      </PageHeader>
      <StepIndicator
        step={2}
        totalSteps={2}
        label={`Configure ${typeMeta[type].label.toLowerCase()}`}
      />
      {type === "Video" ? (
        <BulkVideoView
          courseId={courseId}
          sectionId={sectionId}
          manager={manager}
        />
      ) : (
        <SingleFormView
          key={type}
          courseId={courseId}
          sectionId={sectionId}
          type={type}
        />
      )}
    </>
  );
}

function TypeCard({
  type,
  onClick,
}: {
  type: ContentType;
  onClick: () => void;
}) {
  const meta = typeMeta[type];
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "group flex flex-col items-start gap-3 rounded-xl border bg-card p-5 text-left transition-all",
        "hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        "active:translate-y-0",
      )}
    >
      <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary/15">
        {meta.icon}
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-semibold leading-none">{meta.label}</h3>
        <p className="text-sm text-muted-foreground">{meta.description}</p>
      </div>
      <div className="mt-auto flex items-center gap-1 text-sm font-medium text-primary">
        Get started
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </div>
    </button>
  );
}

function StepIndicator({
  step,
  totalSteps,
  label,
}: {
  step: number;
  totalSteps: number;
  label: string;
}) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="flex items-center gap-1.5" aria-hidden>
        {Array.from({ length: totalSteps }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 rounded-full transition-all",
              i + 1 === step
                ? "w-6 bg-primary"
                : "w-1.5 bg-muted-foreground/30",
            )}
          />
        ))}
      </div>
      <span className="font-medium">
        Step {step} of {totalSteps}
      </span>
      <span className="text-muted-foreground">— {label}</span>
    </div>
  );
}

function BulkVideoView({
  courseId,
  sectionId,
  manager,
}: {
  courseId: string;
  sectionId: string;
  manager: ReturnType<typeof useUploadManager>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { startUploads } = manager;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
        Drop one or more video files. Up to 4 uploads in parallel. Large files
        (&gt; 50 MB) use multipart upload. Title and order are derived from the
        filename and can be edited on the section page after upload.
      </div>
      <label
        htmlFor="video-files"
        className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/20 px-6 py-10 text-center transition-colors hover:bg-muted/40"
      >
        <Upload className="size-8 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">
            Click to select videos, or drop them here
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            MP4, WebM, MOV. Up to 4 in parallel.
          </p>
        </div>
        <input
          ref={fileInputRef}
          id="video-files"
          type="file"
          accept="video/*"
          multiple
          onChange={(e) => {
            const list = e.target.files;
            if (!list) return;
            const files = Array.from(list).filter(
              (f) =>
                f.type.startsWith("video/") ||
                /\.(mp4|webm|mov|m4v)$/i.test(f.name),
            );
            if (files.length > 0) {
              void startUploads(files, { courseId, sectionId });
            }
            e.target.value = "";
          }}
          className="sr-only"
        />
      </label>
    </div>
  );
}

function SingleFormView({
  courseId,
  sectionId,
  type,
}: {
  courseId: string;
  sectionId: string;
  type: ContentType;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [seed] = useState<FormState>(() => buildInitialFormState(null, type));
  const { state, update } = useContentFormState(seed);
  const { upload: uploadFile } = useFileUpload();

  async function handleSubmit() {
    let textUrl = state.textUrl;
    if (state.type === "Text" && state.textEditor.trim().length > 0) {
      const slug =
        state.title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "text-content";
      const file = new File([state.textEditor], `${slug}.md`, {
        type: "text/markdown",
      });
      const uploaded = await uploadFile(file, { kind: "text-markdown" });
      if (!uploaded) return;
      textUrl = uploaded.url;
    }

    let quizUrl = state.quizUrl;
    if (state.type === "Quiz") {
      const resolved = await resolveQuizUrl(state, uploadFile, (msg) =>
        update("quizJsonError", msg),
      );
      if (resolved === false) return;
      if (typeof resolved === "string") quizUrl = resolved;
    }

    let markdownUrl = state.markdownUrl;
    if (state.type !== "Video" && state.markdownEditor.trim().length > 0) {
      const slug =
        state.title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "content-description";
      const file = new File([state.markdownEditor], `${slug}-description.md`, {
        type: "text/markdown",
      });
      const uploaded = await uploadFile(file, { kind: "content-markdown" });
      if (!uploaded) return;
      markdownUrl = uploaded.url;
    }

    const data = buildPayload({ ...state, textUrl, quizUrl, markdownUrl });
    if (!data) {
      toast.error("Title is required");
      return;
    }
    setIsPending(true);
    try {
      await api(
        `/admin/courses/${courseId}/sections/${sectionId}/contents`,
      ).post(data);
      queryClient.invalidateQueries({
        queryKey: queryKeys.contents.all(courseId, sectionId),
      });
      queryClient.invalidateQueries({
        queryKey: queryKeys.sections.all(courseId),
      });
      toast.success(`${typeMeta[type].label} content created`);
      router.push(`/courses/${courseId}/sections/${sectionId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create");
    } finally {
      setIsPending(false);
    }
  }

  return (
    <ContentFormBody
      state={state}
      update={update}
      isEditing={false}
      showTypeSelector={false}
      onSubmit={handleSubmit}
      isPending={isPending}
      submitLabel={`Add ${typeMeta[type].label}`}
    />
  );
}

interface UploadsPanelProps {
  courseId: string;
  sectionId: string;
  manager: ReturnType<typeof useUploadManager>;
}

function UploadsPanel({ courseId, sectionId, manager }: UploadsPanelProps) {
  const tasks = useUploadStore((s) => s.tasks);
  const { cancelTask, dismissTask, clearFinished } = manager;

  const scoped = useMemo(
    () =>
      Object.values(tasks)
        .filter((t) => t.courseId === courseId && t.sectionId === sectionId)
        .sort((a, b) => b.startedAt - a.startedAt),
    [tasks, courseId, sectionId],
  );

  const active = scoped.filter((t) => isActive(t.status));
  const finished = scoped.filter((t) => !isActive(t.status));
  const hasAny = scoped.length > 0;

  if (!hasAny) return null;

  return (
    <Card>
      <CardContent className="space-y-2 pt-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">Active uploads</div>
          {active.length > 0 && (
            <div className="text-xs text-muted-foreground">
              Leave this page — uploads continue in the background. The top nav
              shows live progress.
            </div>
          )}
        </div>
        {scoped.map((t) => (
          <UploadTaskRow
            key={t.id}
            task={t}
            onCancel={() => cancelTask(t.id)}
            onDismiss={() => dismissTask(t.id)}
          />
        ))}
        {active.length === 0 && finished.length > 0 && (
          <div className="flex items-center justify-between rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-4 text-emerald-500" />
              {finished.filter((t) => t.status === "done").length} upload
              {finished.filter((t) => t.status === "done").length === 1
                ? ""
                : "s"}{" "}
              finished
              {finished.some((t) => t.status === "error") && (
                <span className="text-destructive">
                  {finished.filter((t) => t.status === "error").length} failed
                </span>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={() => clearFinished()}>
              <Trash2 className="mr-1 size-4" />
              Clear
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function UploadTaskRow({
  task,
  onCancel,
  onDismiss,
}: {
  task: UploadTask;
  onCancel: () => void;
  onDismiss: () => void;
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
  const phaseLabel =
    task.status === "uploading"
      ? `Uploading ${task.uploadProgress}%`
      : task.status === "processing"
        ? `Processing ${task.processingProgress}%`
        : task.status === "queued"
          ? "Queued"
          : task.status === "done"
            ? "Done"
            : task.status === "cancelled"
              ? "Cancelled"
              : "Error";
  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <StatusIcon status={task.status} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium">{task.filename}</p>
          <Badge variant="outline" className="text-xs">
            {task.filetype.replace("video/", "")}
          </Badge>
          <span className="ml-auto text-xs text-muted-foreground">
            {(task.size / (1024 * 1024)).toFixed(2)} MB
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="w-28 text-xs text-muted-foreground">
            {phaseLabel}
          </span>
          <Progress
            value={overall}
            className="h-2 flex-1"
            aria-label={`${task.filename} progress`}
          />
        </div>
        {task.error && <p className="text-xs text-destructive">{task.error}</p>}
      </div>
      <div className="flex items-center gap-1">
        {active ? (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onCancel}
            aria-label="Cancel upload"
            title="Cancel"
          >
            <Pause className="size-4" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onDismiss}
            aria-label="Dismiss"
            title="Dismiss"
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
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
