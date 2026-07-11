"use client";

import { useState } from "react";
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
import { RichDescriptionField } from "@/components/markdown-text-editor";
import { FileListPicker } from "@/components/file-picker";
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

  const [title, setTitle] = useState<string>(content.title);
  const [description, setDescription] = useState<string>(
    content.description ?? "",
  );
  const [others, setOthers] = useState<FileDescriptor[]>(content.others ?? []);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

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
    try {
      await updateContent.mutateAsync({
        contentId: content.id,
        data: {
          title: title.trim() || content.title,
          description: description.trim() || null,
          others,
        },
      });
      toast.success("Content saved");
      setDirty(false);
      router.push(`/courses/${courseId}/sections/${sectionId}`);
    } catch (err) {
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
