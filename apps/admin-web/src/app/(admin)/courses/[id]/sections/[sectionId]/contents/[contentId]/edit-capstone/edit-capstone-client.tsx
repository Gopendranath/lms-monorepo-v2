"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { Button, buttonVariants } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import { Input } from "@lms/ui/components/input";
import { Label } from "@lms/ui/components/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { PageHeader } from "@/components/page-header";
import {
  MarkdownTextEditor,
  RichDescriptionField,
} from "@/components/markdown-text-editor";
import { FileListPicker } from "@/components/file-picker";
import {
  useFileUpload,
  deleteUpload as removeUpload,
} from "@/hooks/use-uploads";
import {
  useDeleteUpload,
  useUpdateContent,
  type ContentItem,
  type FileDescriptor,
} from "@/hooks/use-contents";
import { toast } from "sonner";

interface EditCapstoneClientProps {
  courseId: string;
  sectionId: string;
  content: ContentItem;
}

export function EditCapstoneClient({
  courseId,
  sectionId,
  content,
}: EditCapstoneClientProps) {
  const router = useRouter();
  const { upload: uploadFile } = useFileUpload();
  const updateContent = useUpdateContent(courseId, sectionId);
  const deleteUpload = useDeleteUpload();

  const [configText, setConfigText] = useState<string | null>(null);
  const [configDirty, setConfigDirty] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState<string>(content.title);
  const [description, setDescription] = useState<string>(
    content.description ?? "",
  );
  const [attachments, setAttachments] = useState<FileDescriptor[]>(
    content.capstone?.attachments ?? [],
  );
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [markdownDirty, setMarkdownDirty] = useState(false);
  const [markdownLoadError, setMarkdownLoadError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!content.capstone?.configUrl) {
      setConfigText("");
      return;
    }
    let cancelled = false;
    setLoadError(null);
    fetch(`/api/v1/admin/content/${content.id}/capstone-config`, {
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (!cancelled) setConfigText(text);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load config",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [content.id, content.capstone?.configUrl]);

  useEffect(() => {
    if (!content.markdownUrl) {
      setMarkdown("");
      return;
    }
    let cancelled = false;
    setMarkdownLoadError(null);
    fetch(`/api/v1/admin/content/${content.id}/description-markdown`, {
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (!cancelled) {
          setMarkdown(text);
          setMarkdownDirty(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMarkdownLoadError(
            err instanceof Error
              ? err.message
              : "Failed to load description markdown",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [content.id, content.markdownUrl]);

  function handleRemoveUpload(file: FileDescriptor) {
    deleteUpload.mutate(file.url, {
      onError: (err) => {
        toast.error(
          `Failed to delete file from storage: ${
            err instanceof Error ? err.message : "unknown error"
          }`,
        );
      },
    });
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    let newConfigUrl: string | null = null;
    let newMarkdownUrl: string | null = null;
    try {
      let configUrl: string | null = content.capstone?.configUrl ?? null;
      if (configDirty && configText != null) {
        const slug =
          title
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") || "capstone";
        const file = new File([configText], `${slug}.md`, {
          type: "text/markdown",
        });
        const uploaded = await uploadFile(file, { kind: "capstone-config" });
        if (!uploaded) {
          setSaving(false);
          return;
        }
        newConfigUrl = uploaded.url;
        configUrl = newConfigUrl;
      }

      if (markdownDirty && markdown != null) {
        const slug =
          title
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") || "capstone";
        const mdFile = new File([markdown], `${slug}-description.md`, {
          type: "text/markdown",
        });
        const mdUploaded = await uploadFile(mdFile, {
          kind: "content-markdown",
        });
        if (!mdUploaded) {
          setSaving(false);
          return;
        }
        newMarkdownUrl = mdUploaded.url;
      }

      await updateContent.mutateAsync({
        contentId: content.id,
        data: {
          title: title.trim() || content.title,
          description: description.trim() || null,
          markdownUrl: newMarkdownUrl ?? undefined,
          capstone: {
            configUrl,
            attachments,
          },
        },
      });
      router.push(`/courses/${courseId}/sections/${sectionId}`);
    } catch (err) {
      if (newConfigUrl) await removeUpload(newConfigUrl);
      if (newMarkdownUrl) await removeUpload(newMarkdownUrl);
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (configText == null && !loadError) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" />
        Loading config…
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href={`/courses/${courseId}/sections/${sectionId}`}
          className={buttonVariants({ variant: "ghost", size: "sm" })}
        >
          <ArrowLeft className="mr-1 size-4" />
          Back to Section
        </Link>
      </div>

      <PageHeader
        title="Edit capstone"
        description="Update the capstone spec, attachments, and metadata."
      >
        <Badge variant="secondary" className="text-xs">
          Capstone
        </Badge>
        <Button onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Save className="mr-2 size-4" />
          )}
          {saving ? "Uploading…" : "Save"}
        </Button>
      </PageHeader>

      {loadError && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          Failed to load config: {loadError}. You can still save to overwrite
          the file.
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="edit-capstone-title">Title</Label>
        <Input
          id="edit-capstone-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Capstone title"
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Description</CardTitle>
          <CardDescription>
            Short blurb shown alongside the capstone spec. Write it, or load
            from a markdown file / URL.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RichDescriptionField
            value={description}
            onChange={setDescription}
            id="edit-capstone-desc"
            placeholder="Optional markdown description…"
            rows={8}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Markdown description</CardTitle>
          <CardDescription>
            {markdownDirty
              ? "Unsaved changes"
              : "Rich description shown to learners when they open this capstone. Stored as a .md file in R2."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {markdownLoadError && (
            <div className="mb-3 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              Failed to load description: {markdownLoadError}. You can still
              write new markdown and save to overwrite.
            </div>
          )}
          <MarkdownTextEditor
            value={markdown ?? ""}
            onChange={(next) => {
              setMarkdown(next);
              setMarkdownDirty(true);
            }}
            id="edit-capstone-description-markdown"
            placeholder="# Description&#10;&#10;Optional rich markdown shown to learners."
            rows={12}
            disabled={markdown == null && !markdownLoadError}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Capstone spec</CardTitle>
          <CardDescription>
            Markdown describing the assignment, rubric, and submission
            instructions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MarkdownTextEditor
            value={configText ?? ""}
            onChange={(next) => {
              setConfigText(next);
              setConfigDirty(true);
            }}
            id="edit-capstone-config"
            placeholder="# Capstone spec&#10;&#10;Describe the deliverable..."
            rows={20}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Attachments</CardTitle>
          <CardDescription>
            Starter files, datasets, or templates learners download.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FileListPicker
            label="Attachment files"
            description="ZIP, PDF, or CSV files for the capstone."
            kind="attachment"
            accept=".zip,.pdf,.csv,application/zip,application/pdf,text/csv"
            files={attachments}
            onChange={setAttachments}
            onRemove={handleRemoveUpload}
          />
        </CardContent>
      </Card>
    </div>
  );
}
