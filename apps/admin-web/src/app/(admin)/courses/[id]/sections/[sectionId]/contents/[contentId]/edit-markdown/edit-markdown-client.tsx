"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, Eye, Loader2, Pencil, Save } from "lucide-react";
import { Button, buttonVariants } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { Tabs, TabsList, TabsTrigger } from "@lms/ui/components/tabs";
import { Textarea } from "@lms/ui/components/textarea";
import { PageHeader } from "@/components/page-header";
import { useFileUpload, deleteUpload } from "@/hooks/use-uploads";
import { useUpdateContent, type ContentItem } from "@/hooks/use-contents";
import { toast } from "sonner";

interface EditMarkdownClientProps {
  courseId: string;
  sectionId: string;
  content: ContentItem;
}

type Mode = "raw" | "preview";

export function EditMarkdownClient({
  courseId,
  sectionId,
  content,
}: EditMarkdownClientProps) {
  const router = useRouter();
  const { upload: uploadFile } = useFileUpload();
  const updateContent = useUpdateContent(courseId, sectionId);

  const [markdown, setMarkdown] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("raw");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [description, setDescription] = useState<string | null>(null);
  const [descriptionDirty, setDescriptionDirty] = useState(false);
  const [descriptionLoadError, setDescriptionLoadError] = useState<
    string | null
  >(null);

  useEffect(() => {
    if (!content.textUrl) {
      setMarkdown("");
      return;
    }
    let cancelled = false;
    setLoadError(null);
    fetch(`/api/v1/admin/content/${content.id}/markdown`, {
      credentials: "include",
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (!cancelled) setMarkdown(text);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load markdown",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [content.id, content.textUrl]);

  useEffect(() => {
    if (!content.markdownUrl) {
      setDescription("");
      return;
    }
    let cancelled = false;
    setDescriptionLoadError(null);
    fetch(`/api/v1/admin/content/${content.id}/description-markdown`, {
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (!cancelled) {
          setDescription(text);
          setDescriptionDirty(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDescriptionLoadError(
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

  async function handleSave() {
    if (markdown == null || saving) return;
    setSaving(true);
    let uploaded: Awaited<ReturnType<typeof uploadFile>> | null = null;
    let markdownUrl: string | null = null;
    try {
      const slug =
        content.title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "text-content";
      const file = new File([markdown], `${slug}.md`, {
        type: "text/markdown",
      });
      uploaded = await uploadFile(file, { kind: "text-markdown" });
      if (!uploaded) {
        setSaving(false);
        return;
      }

      if (descriptionDirty && description != null) {
        const mdFile = new File([description], `${slug}-description.md`, {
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
          textUrl: uploaded.url,
          markdownUrl: markdownUrl ?? undefined,
        },
      });
      setDirty(false);
      router.push(`/courses/${courseId}/sections/${sectionId}`);
    } catch (err) {
      if (uploaded) await deleteUpload(uploaded.url);
      if (markdownUrl) await deleteUpload(markdownUrl);
      toast.error(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  if (markdown == null && !loadError) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading markdown…
        </div>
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
        title={content.title}
        description="Edit the markdown content. Switch between raw markdown and live preview."
      >
        <Badge variant="secondary" className="text-xs">
          {content.type}
        </Badge>
        <Button
          onClick={handleSave}
          disabled={saving || !dirty || markdown == null}
        >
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
          Failed to load markdown: {loadError}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div>
              <CardTitle>Markdown</CardTitle>
              <CardDescription>
                {dirty
                  ? "Unsaved changes"
                  : "Changes will overwrite the existing .md file in storage."}
              </CardDescription>
            </div>
            <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
              <TabsList>
                <TabsTrigger value="raw" className="cursor-pointer gap-1">
                  <Pencil className="size-3" /> Raw
                </TabsTrigger>
                <TabsTrigger value="preview" className="cursor-pointer gap-1">
                  <Eye className="size-3" /> Preview
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent>
          {mode === "raw" ? (
            <Textarea
              value={markdown ?? ""}
              onChange={(e) => {
                setMarkdown(e.target.value);
                setDirty(true);
              }}
              placeholder="Write your markdown here…"
              rows={24}
              className="font-mono text-sm"
              disabled={markdown == null}
            />
          ) : (
            <div className="min-h-[480px] rounded-md border bg-muted/20 p-4">
              {markdown == null ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : markdown.trim().length === 0 ? (
                <p className="text-sm text-muted-foreground italic">
                  Empty markdown. Switch to Raw to add content.
                </p>
              ) : (
                <article className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {markdown}
                  </ReactMarkdown>
                </article>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Markdown description</CardTitle>
          <CardDescription>
            {descriptionDirty
              ? "Unsaved changes"
              : "Rich description shown to learners when they open this text content. Stored as a separate .md file in R2."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {descriptionLoadError && (
            <div className="mb-3 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
              Failed to load description: {descriptionLoadError}. You can still
              write new markdown and save to overwrite.
            </div>
          )}
          {mode === "raw" ? (
            <Textarea
              value={description ?? ""}
              onChange={(e) => {
                setDescription(e.target.value);
                setDescriptionDirty(true);
              }}
              placeholder="Optional rich description shown to learners…"
              rows={12}
              className="font-mono text-sm"
              disabled={description == null && !descriptionLoadError}
            />
          ) : (
            <div className="min-h-[320px] rounded-md border bg-muted/20 p-4">
              {description == null ? (
                <p className="text-sm text-muted-foreground">Loading…</p>
              ) : description.trim().length === 0 ? (
                <p className="text-sm text-muted-foreground italic">
                  Empty description. Switch to Raw to add content.
                </p>
              ) : (
                <article className="prose prose-sm dark:prose-invert max-w-none">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {description}
                  </ReactMarkdown>
                </article>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
