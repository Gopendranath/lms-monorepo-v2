"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, Loader2, Pencil, Save } from "lucide-react";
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
import { Tabs, TabsList, TabsTrigger } from "@lms/ui/components/tabs";
import { Separator } from "@lms/ui/components/separator";
import { PageHeader } from "@/components/page-header";
import { MarkdownTextEditor } from "@/components/markdown-text-editor";
import {
  QuizJsonEditor,
  QuizManualEditor,
  jsonToQuizDraft,
  newQuizQuestionDraft,
  validateQuizJsonString,
  type QuizQuestionDraft,
} from "@/components/quiz-editor";
import { useFileUpload, deleteUpload } from "@/hooks/use-uploads";
import { useUpdateContent, type ContentItem } from "@/hooks/use-contents";
import { toast } from "sonner";
import { QUIZ_JSON_DEMO, type QuizJson } from "@lms/types";

interface EditQuizClientProps {
  courseId: string;
  sectionId: string;
  content: ContentItem;
}

type Mode = "json" | "manual";

export function EditQuizClient({
  courseId,
  sectionId,
  content,
}: EditQuizClientProps) {
  const router = useRouter();
  const { upload: uploadFile } = useFileUpload();
  const updateContent = useUpdateContent(courseId, sectionId);

  const [json, setJson] = useState<QuizJson | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<Mode>("json");
  const [jsonText, setJsonText] = useState<string>("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [title, setTitle] = useState<string>(content.title);
  const [attempts, setAttempts] = useState<string>(
    content.attempts != null ? String(content.attempts) : "",
  );
  const [demoCopied, setDemoCopied] = useState(false);
  const [markdown, setMarkdown] = useState<string | null>(null);
  const [markdownDirty, setMarkdownDirty] = useState(false);
  const [markdownLoadError, setMarkdownLoadError] = useState<string | null>(
    null,
  );

  async function handleCopyDemo() {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(QUIZ_JSON_DEMO, null, 2),
      );
      setDemoCopied(true);
      setTimeout(() => setDemoCopied(false), 1500);
    } catch {
      toast.error("Copy failed — check browser permissions");
    }
  }

  useEffect(() => {
    if (!content.quizUrl) {
      setJson(QUIZ_JSON_DEMO);
      setJsonText(JSON.stringify(QUIZ_JSON_DEMO, null, 2));
      return;
    }
    let cancelled = false;
    setLoadError(null);
    fetch(`/api/v1/admin/content/${content.id}/quiz-json`, {
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (cancelled) return;
        const result = validateQuizJsonString(text);
        if (result.ok && result.data) {
          setJson(result.data);
          setJsonText(text);
        } else {
          setLoadError(
            result.error ?? "Stored quiz JSON failed schema validation",
          );
          setJsonText(text);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to load quiz JSON",
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [content.id, content.quizUrl]);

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

  function handleFormat() {
    const result = validateQuizJsonString(jsonText);
    if (result.ok && result.data) {
      setJsonText(JSON.stringify(result.data, null, 2));
      setJsonError(null);
      setDirty(true);
    } else {
      setJsonError(result.error ?? "Invalid JSON");
    }
  }

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    let uploaded: Awaited<ReturnType<typeof uploadFile>> | null = null;
    let markdownUrl: string | null = null;
    try {
      let parsed: QuizJson | null = null;

      if (mode === "json") {
        const result = validateQuizJsonString(jsonText);
        if (!result.ok || !result.data) {
          setJsonError(result.error ?? "Invalid JSON");
          toast.error("Fix JSON errors before saving");
          setSaving(false);
          return;
        }
        parsed = result.data;
      } else if (json) {
        parsed = json;
      }

      if (!parsed) {
        toast.error("No quiz to save");
        setSaving(false);
        return;
      }

      const slug =
        content.title
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") || "quiz";
      const file = new File([JSON.stringify(parsed, null, 2)], `${slug}.json`, {
        type: "application/json",
      });
      uploaded = await uploadFile(file, { kind: "quiz-json" });
      if (!uploaded) {
        setSaving(false);
        return;
      }

      if (markdownDirty && markdown != null) {
        const mdSlug =
          (title.trim() || content.title)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") || "quiz";
        const mdFile = new File([markdown], `${mdSlug}-description.md`, {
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
          quizUrl: uploaded.url,
          markdownUrl: markdownUrl ?? undefined,
          attempts: attempts ? Number(attempts) : null,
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

  const summary = useMemo(() => {
    if (!json) return null;
    const total = json.questions.reduce((s, q) => s + (q.points ?? 1), 0);
    return `${json.questions.length} question${json.questions.length === 1 ? "" : "s"} · ${total} point${total === 1 ? "" : "s"} · pass ${json.passingScore}%`;
  }, [json]);

  if (json == null && !loadError) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading quiz…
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
        title="Edit quiz"
        description={
          summary ??
          "Edit the quiz definition in JSON or using the manual editor."
        }
      >
        <Badge variant="secondary" className="text-xs">
          Quiz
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

      <div className="space-y-2">
        <Label htmlFor="edit-quiz-title">Title</Label>
        <Input
          id="edit-quiz-title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setDirty(true);
          }}
          placeholder="Quiz title"
        />
      </div>

      {loadError && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
          {loadError}. You can still edit the JSON below and save to overwrite.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <label
            htmlFor="edit-quiz-attempts"
            className="text-xs uppercase tracking-wide text-muted-foreground"
          >
            Max attempts
          </label>
          <input
            id="edit-quiz-attempts"
            type="number"
            min={1}
            value={attempts}
            onChange={(e) => {
              setAttempts(e.target.value);
              setDirty(true);
            }}
            placeholder="Unlimited"
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>
        <div className="sm:col-span-2 flex items-end justify-end">
          <Tabs value={mode} onValueChange={(v) => setMode(v as Mode)}>
            <TabsList className="h-7 w-fit p-0.5">
              <TabsTrigger
                value="json"
                className="cursor-pointer gap-1 px-2 py-0.5 text-xs"
              >
                <Pencil className="size-3" /> JSON
              </TabsTrigger>
              <TabsTrigger
                value="manual"
                className="cursor-pointer gap-1 px-2 py-0.5 text-xs"
              >
                <Eye className="size-3" /> Preview
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Markdown description</CardTitle>
          <CardDescription>
            {markdownDirty
              ? "Unsaved changes"
              : "Rich description shown to learners when they open this quiz. Stored as a .md file in R2."}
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
            id="edit-quiz-description-markdown"
            placeholder="# Description&#10;&#10;Optional rich markdown shown to learners."
            rows={12}
            disabled={markdown == null && !markdownLoadError}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quiz JSON</CardTitle>
          <CardDescription>
            {dirty
              ? "Unsaved changes"
              : "Changes will overwrite the existing .json file in storage."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {mode === "json" ? (
            <QuizJsonEditor
              value={jsonText}
              onChange={(next) => {
                setJsonText(next);
                setJsonError(null);
                setDirty(true);
              }}
              error={jsonError ?? undefined}
              onFormat={handleFormat}
              onCopyDemo={handleCopyDemo}
              demoCopied={demoCopied}
            />
          ) : json ? (
            <div className="rounded-md border bg-muted/20 p-4">
              <QuizManualEditor
                meta={{
                  title: json.title,
                  description: json.description ?? "",
                  passingScore: String(json.passingScore ?? 70),
                  shuffle: json.shuffleQuestions ?? false,
                  timeLimit:
                    json.timeLimit != null ? String(json.timeLimit) : "",
                }}
                questions={jsonToManualQuestions(json)}
                onMetaChange={() => undefined}
                onQuestionsChange={() => undefined}
              />
              <Separator className="my-3" />
              <p className="text-xs text-muted-foreground">
                The manual view here is read-only. Switch to JSON to make
                changes.
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

// local helper to keep the file self-contained
function jsonToManualQuestions(json: QuizJson): QuizQuestionDraft[] {
  if (json.questions.length === 0) {
    return [newQuizQuestionDraft("single")];
  }
  return jsonToQuizDraft(json).questions;
}
