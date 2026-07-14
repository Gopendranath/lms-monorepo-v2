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

interface EditOtherClientProps {
  courseId: string;
  sectionId: string;
  content: ContentItem;
}

export function EditOtherClient({
  courseId,
  sectionId,
  content,
}: EditOtherClientProps) {
  const router = useRouter();
  const updateContent = useUpdateContent(courseId, sectionId);
  const deleteUpload = useDeleteUpload();
  const { upload: uploadFile } = useFileUpload();

  const [title, setTitle] = useState<string>(content.title);
  const [description, setDescription] = useState<string>(
    content.description ?? "",
  );
  const [others, setOthers] = useState<FileDescriptor[]>(content.others ?? []);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [markdownDirty, setMarkdownDirty] = useState(false);
  const [markdownLoadError, setMarkdownLoadError] = useState<string | null>(
    null,
  );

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
    let markdownUrl: string | null = null;
    try {
      if (markdownDirty && markdown != null) {
        const slug =
          (title.trim() || content.title)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") || "other";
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
        markdownUrl = mdUploaded.url;
      }

      await updateContent.mutateAsync({
        contentId: content.id,
        data: {
          title: title.trim() || content.title,
          description: description.trim() || null,
          markdownUrl: markdownUrl ?? undefined,
          others,
        },
      });
      setDirty(false);
      router.push(`/courses/${courseId}/sections/${sectionId}`);
    } catch (err) {
      if (markdownUrl) await removeUpload(markdownUrl);
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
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
        title="Edit other content"
        description="Update the description and attached files."
      >
        <Badge variant="secondary" className="text-xs">
          Other
        </Badge>
        <Button onClick={handleSave} disabled={saving || !dirty}>
          {saving ? (
            <Loader2 className="mr-2 size-4 animate-spin" />
          ) : (
            <Save className="mr-2 size-4" />
          )}
          {saving ? "Saving…" : "Save"}
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="edit-other-title">Title</Label>
          <Input
            id="edit-other-title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            placeholder="Content title"
          />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Description</CardTitle>
          <CardDescription>
            {dirty
              ? "Unsaved changes"
              : "Markdown rendered alongside the files."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RichDescriptionField
            value={description}
            onChange={(next) => {
              setDescription(next);
              setDirty(true);
            }}
            id="edit-other-description"
            placeholder="Write a description, or load from a markdown file / URL…"
            rows={16}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Markdown description</CardTitle>
          <CardDescription>
            {markdownDirty
              ? "Unsaved changes"
              : "Rich description shown to learners when they open this content. Stored as a .md file in R2."}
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
              setDirty(true);
            }}
            id="edit-other-description-markdown"
            placeholder="# Description&#10;&#10;Optional rich markdown shown to learners."
            rows={12}
            disabled={markdown == null && !markdownLoadError}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Files</CardTitle>
          <CardDescription>
            Any file type that does not fit the other categories.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <FileListPicker
            label="Other files"
            description="Anything goes."
            kind="other"
            accept="*/*"
            files={others}
            onChange={(next) => {
              setOthers(next);
              setDirty(true);
            }}
            onRemove={handleRemoveUpload}
          />
        </CardContent>
      </Card>
    </div>
  );
}
