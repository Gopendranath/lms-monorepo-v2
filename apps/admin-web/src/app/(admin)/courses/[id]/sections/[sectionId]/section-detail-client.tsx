"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Eye,
  FileText,
  Loader2,
  NotebookText,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import { Button, buttonVariants } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Skeleton } from "@lms/ui/components/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@lms/ui/components/dialog";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ContentForm } from "@/components/content-form";
import {
  useContents,
  useDeleteContent,
  useMoveContent,
  useUpdateContent,
  type ContentItem,
  type MoveDirection,
} from "@/hooks/use-contents";
import { useSection, type Section } from "@/hooks/use-courses";

interface SectionDetailClientProps {
  courseId: string;
  sectionId: string;
  initialSection: Section;
  initialContents: {
    content: ContentItem[];
    total: number;
    page: number;
    limit: number;
  };
}

const typeIcon: Record<string, React.ReactNode> = {
  Video: <span aria-hidden>🎬</span>,
  Text: <FileText className="size-4" />,
  Quiz: <span aria-hidden>📝</span>,
  Capstone: <span aria-hidden>🏆</span>,
  Supplementary: <span aria-hidden>📎</span>,
  Other: <span aria-hidden>📦</span>,
};

function editRouteFor(
  courseId: string,
  sectionId: string,
  contentId: string,
  type: string,
): string | null {
  switch (type) {
    case "Text":
      return `/courses/${courseId}/sections/${sectionId}/contents/${contentId}/edit-markdown`;
    case "Quiz":
      return `/courses/${courseId}/sections/${sectionId}/contents/${contentId}/edit-quiz`;
    case "Capstone":
      return `/courses/${courseId}/sections/${sectionId}/contents/${contentId}/edit-capstone`;
    case "Supplementary":
      return `/courses/${courseId}/sections/${sectionId}/contents/${contentId}/edit-supplementary`;
    case "Other":
      return `/courses/${courseId}/sections/${sectionId}/contents/${contentId}/edit-other`;
    default:
      return null;
  }
}

function editTitleFor(type: string): string {
  switch (type) {
    case "Text":
      return "Edit markdown";
    case "Quiz":
      return "Edit quiz JSON";
    case "Capstone":
      return "Edit capstone";
    case "Supplementary":
      return "Edit supplementary";
    case "Other":
      return "Edit content";
    default:
      return "Edit";
  }
}

export function SectionDetailClient({
  courseId,
  sectionId,
  initialSection,
  initialContents,
}: SectionDetailClientProps) {
  const router = useRouter();
  const { data: section } = useSection(courseId, sectionId, initialSection);
  const { data: contentsData, isLoading } = useContents(
    courseId,
    sectionId,
    { limit: 100 },
    initialContents,
  );
  const deleteContent = useDeleteContent(courseId, sectionId);
  const updateContent = useUpdateContent(courseId, sectionId);
  const moveContent = useMoveContent(courseId, sectionId);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [descriptionItem, setDescriptionItem] = useState<ContentItem | null>(
    null,
  );
  const [descriptionMarkdown, setDescriptionMarkdown] = useState<string | null>(
    null,
  );
  const [descriptionLoadError, setDescriptionLoadError] = useState<
    string | null
  >(null);
  const [descriptionLoading, setDescriptionLoading] = useState(false);

  useEffect(() => {
    if (!descriptionItem) {
      setDescriptionMarkdown(null);
      setDescriptionLoadError(null);
      setDescriptionLoading(false);
      return;
    }
    if (descriptionItem.type === "Video") {
      setDescriptionMarkdown(descriptionItem.description ?? "");
      setDescriptionLoadError(null);
      setDescriptionLoading(false);
      return;
    }
    if (!descriptionItem.markdownUrl) {
      setDescriptionMarkdown(null);
      setDescriptionLoadError(null);
      setDescriptionLoading(false);
      return;
    }
    let cancelled = false;
    setDescriptionLoading(true);
    setDescriptionLoadError(null);
    fetch(`/api/v1/admin/content/${descriptionItem.id}/description-markdown`, {
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (!cancelled) {
          setDescriptionMarkdown(text);
          setDescriptionLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDescriptionLoadError(
            err instanceof Error
              ? err.message
              : "Failed to load description markdown",
          );
          setDescriptionLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [descriptionItem]);

  const items = contentsData?.content ?? [];
  const total = contentsData?.total ?? 0;
  const isMoving = moveContent.isPending;

  if (!section) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  async function handleDelete() {
    if (!deletingId) return;
    await deleteContent.mutateAsync(deletingId);
    setDeletingId(null);
  }

  async function handleMove(contentId: string, direction: MoveDirection) {
    await moveContent.mutateAsync({ contentId, direction });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href={`/courses/${courseId}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="mr-1 size-4" />
          Back to Course
        </Link>
      </div>
      <PageHeader
        title={section.title}
        description={
          section.description || `Section ${section.order} of this course`
        }
      >
        <Badge variant="outline" className="gap-1 text-xs">
          {section.isPublic ? "Public preview" : "Members only"}
        </Badge>
        <Button
          nativeButton={false}
          render={
            <Link href={`/courses/${courseId}/sections/${sectionId}/add`} />
          }
        >
          <Plus className="mr-2 size-4" />
          Add Content
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>Content</CardTitle>
          <CardDescription>
            {total} item{total === 1 ? "" : "s"} in this section
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No content yet. Use{" "}
              <Link
                href={`/courses/${courseId}/sections/${sectionId}/add`}
                className="font-medium text-primary underline-offset-2 hover:underline"
              >
                Add Content
              </Link>{" "}
              to upload videos (in parallel) or add other types.
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((item, idx) => {
                const hasDescription =
                  item.type !== "Video"
                    ? Boolean(item.markdownUrl)
                    : Boolean(item.description);
                return (
                  <div
                    key={item.id}
                    className="flex w-full items-center gap-3 rounded-lg border p-3 text-left"
                  >
                    <span className="flex size-8 items-center justify-center rounded-md bg-muted text-base">
                      {typeIcon[item.type] ?? <FileText className="size-4" />}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">
                          {item.title}
                        </p>
                        <Badge variant="secondary" className="text-xs">
                          {item.type}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>#{item.order ?? idx + 1}</span>
                        {item.type === "Video" && item.video?.playlist && (
                          <StatusBadge status="HLS ready" />
                        )}
                        {item.type === "Quiz" && item.attempts != null && (
                          <span>Max attempts: {item.attempts}</span>
                        )}
                        <span>{item._count.progress} progress</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {item.type === "Video" ? (
                        <Button
                          nativeButton={false}
                          variant="ghost"
                          size="icon-sm"
                          title="Open video player"
                          disabled={!item.video?.playlist}
                          render={
                            <Link
                              href={`/courses/${courseId}/sections/${sectionId}/contents/${item.id}/view`}
                            />
                          }
                        >
                          <Play className="size-4" />
                        </Button>
                      ) : null}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title={
                          item.type === "Video"
                            ? "View description"
                            : "View markdown description"
                        }
                        disabled={!hasDescription}
                        onClick={() => setDescriptionItem(item)}
                      >
                        <Eye className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Move to top"
                        disabled={idx === 0 || isMoving}
                        onClick={() => handleMove(item.id, "top")}
                      >
                        <ChevronsUp className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Move up"
                        disabled={idx === 0 || isMoving}
                        onClick={() => handleMove(item.id, "up")}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Move down"
                        disabled={idx === items.length - 1 || isMoving}
                        onClick={() => handleMove(item.id, "down")}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title="Move to bottom"
                        disabled={idx === items.length - 1 || isMoving}
                        onClick={() => handleMove(item.id, "bottom")}
                      >
                        <ChevronsDown className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        title={editTitleFor(item.type)}
                        onClick={() => {
                          const target = editRouteFor(
                            courseId,
                            sectionId,
                            item.id,
                            item.type,
                          );
                          if (target) {
                            router.push(target);
                            return;
                          }
                          setEditingItem(item);
                        }}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive"
                        onClick={() => setDeletingId(item.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!deletingId}
        onOpenChange={(o) => {
          if (!o) setDeletingId(null);
        }}
        title="Delete Content"
        description="This content will be removed from the section. This action cannot be undone."
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={handleDelete}
      />

      <ContentForm
        open={!!editingItem}
        onOpenChange={(o) => {
          if (!o) setEditingItem(null);
        }}
        content={editingItem}
        onSubmit={() => {}}
        onUpdate={async (data) => {
          if (!editingItem) return;
          await updateContent.mutateAsync({
            contentId: editingItem.id,
            data,
          });
          setEditingItem(null);
        }}
        isPending={updateContent.isPending}
      />

      <Dialog
        open={!!descriptionItem}
        onOpenChange={(o) => {
          if (!o) setDescriptionItem(null);
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          {descriptionItem && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <NotebookText className="size-4" />
                  {descriptionItem.title}
                </DialogTitle>
                <DialogDescription>
                  {descriptionItem.type === "Video"
                    ? "Short description for this content."
                    : "Markdown description loaded from R2."}
                </DialogDescription>
              </DialogHeader>
              <div className="mt-3">
                {descriptionLoading ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    Loading description…
                  </div>
                ) : descriptionLoadError ? (
                  <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                    Failed to load description: {descriptionLoadError}
                  </div>
                ) : descriptionMarkdown == null ? (
                  <div className="text-sm text-muted-foreground">
                    No description available.
                  </div>
                ) : descriptionMarkdown.trim().length === 0 ? (
                  <div className="text-sm italic text-muted-foreground">
                    Description is empty.
                  </div>
                ) : (
                  <article className="prose prose-sm dark:prose-invert max-w-none">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {descriptionMarkdown}
                    </ReactMarkdown>
                  </article>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
