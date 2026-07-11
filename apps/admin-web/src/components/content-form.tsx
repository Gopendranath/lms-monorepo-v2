"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import Image from "next/image";
import {
  Clipboard,
  FileJson,
  Loader2,
  ListChecks,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import { Label } from "@lms/ui/components/label";
import { Textarea } from "@lms/ui/components/textarea";
import { Badge } from "@lms/ui/components/badge";
import { Progress } from "@lms/ui/components/progress";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@lms/ui/components/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lms/ui/components/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@lms/ui/components/dialog";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import {
  FileListPicker,
  FilePicker,
  LanguageMapPicker,
} from "@/components/file-picker";
import {
  QuizJsonEditor,
  QuizManualEditor,
  buildQuizJson,
  jsonToQuizDraft,
  newQuizDraft,
  validateQuizJsonString,
  type QuizDraftMeta,
  type QuizDraftQuestions,
} from "@/components/quiz-editor";
import { useFileUpload } from "@/hooks/use-uploads";
import { api } from "@/lib/api";
import {
  contentTypes,
  useDeleteUpload,
  type ContentItem,
  type ContentType,
  type CreateContentInput,
  type FileDescriptor,
  type TimelineInput,
  type UpdateContentInput,
} from "@/hooks/use-contents";
import {
  MarkdownTextEditor,
  RichDescriptionField,
} from "@/components/markdown-text-editor";
import { QUIZ_JSON_DEMO } from "@lms/types";

// ──────────────────────────────────────────
// Form state + payload (shared by dialog + inline)
// ──────────────────────────────────────────

export interface FormState {
  type: ContentType;
  title: string;
  description: string;
  order: string;
  // Markdown description (R2) — non-Video types only
  markdownUrl: string;
  markdownEditor: string;
  // Video
  videoSource: FileDescriptor | null;
  videoPlaylist: string;
  videoThumbnail: FileDescriptor | null;
  videoMaterials: FileDescriptor[];
  videoSubtitles: Record<string, string>;
  videoTranscriptions: Record<string, string>;
  timelines: TimelineInput[];
  heatmap: { time: string; value: string }[];
  // Text
  textUrl: string;
  textEditor: string;
  // Quiz
  quizMode: "manual" | "json";
  quizMeta: QuizDraftMeta;
  quizQuestions: QuizDraftQuestions;
  quizJsonText: string;
  quizJsonError: string;
  quizUrl: string;
  attempts: string;
  // Capstone
  capstoneConfig: FileDescriptor | null;
  capstoneAttachments: FileDescriptor[];
  // Supplementary
  supplements: FileDescriptor[];
  // Other
  others: FileDescriptor[];
}

export function buildInitialFormState(
  content?: ContentItem | null,
  defaultType: ContentType = "Video",
): FormState {
  return {
    type: content?.type ?? defaultType,
    title: content?.title ?? "",
    description: content?.description ?? "",
    order: content?.order != null ? String(content.order) : "",
    markdownUrl: content?.markdownUrl ?? "",
    markdownEditor: "",
    videoSource: content?.video?.source
      ? {
          filename: "Source video",
          size: content.video.size != null ? String(content.video.size) : "0",
          filetype: "video/mp4",
          url: content.video.source,
        }
      : null,
    videoPlaylist: content?.video?.playlist ?? "",
    videoThumbnail: content?.video?.thumbnail
      ? {
          filename: "Thumbnail",
          size:
            content.video.thumbnailSize != null
              ? String(content.video.thumbnailSize)
              : "0",
          filetype: "image/jpeg",
          url: content.video.thumbnail,
        }
      : null,
    videoMaterials:
      content?.video?.materials?.map((m) => ({
        filename: m.filename,
        size: m.size,
        filetype: m.filetype,
        url: m.url,
      })) ?? [],
    videoSubtitles: Object.fromEntries(
      content?.video?.subtitles?.map((s) => [s.language, s.url]) ?? [],
    ),
    videoTranscriptions: Object.fromEntries(
      content?.video?.transcriptions?.map((t) => [t.language, t.url]) ?? [],
    ),
    timelines:
      content?.timelines?.map((t) => ({
        title: t.title,
        start: t.start,
        end: t.end,
      })) ?? [],
    heatmap:
      content?.heatmap?.map((h) => ({
        time: String(h.time),
        value: String(h.value),
      })) ?? [],
    textUrl: content?.textUrl ?? "",
    textEditor: "",
    quizMode: "manual",
    quizMeta: (() => {
      const draft = newQuizDraft();
      return draft.meta;
    })(),
    quizQuestions: (() => {
      const draft = newQuizDraft();
      return draft.questions;
    })(),
    quizJsonText: "",
    quizJsonError: "",
    quizUrl: content?.quizUrl ?? "",
    attempts: content?.attempts != null ? String(content.attempts) : "",
    capstoneConfig: content?.capstone?.configUrl
      ? {
          filename: "Capstone config",
          size: "0",
          filetype: "text/markdown",
          url: content.capstone.configUrl,
        }
      : null,
    capstoneAttachments:
      content?.capstone?.attachments?.map((a) => ({
        filename: a.filename,
        size: a.size,
        filetype: a.filetype,
        url: a.url,
      })) ?? [],
    supplements:
      content?.supplements?.map((s) => ({
        filename: s.filename,
        size: s.size,
        filetype: s.filetype,
        url: s.url,
      })) ?? [],
    others:
      content?.others?.map((o) => ({
        filename: o.filename,
        size: o.size,
        filetype: o.filetype,
        url: o.url,
      })) ?? [],
  };
}

export function buildPayload(state: FormState): CreateContentInput | null {
  const title = state.title.trim();
  if (!title) return null;
  const order = state.order ? Number(state.order) : undefined;
  const description = state.description.trim() || undefined;
  const markdownUrl = state.markdownUrl.trim() || undefined;

  switch (state.type) {
    case "Video": {
      const subtitles = Object.entries(state.videoSubtitles).map(
        ([language, url]) => ({ language, url }),
      );
      const transcriptions = Object.entries(state.videoTranscriptions).map(
        ([language, url]) => ({ language, url }),
      );
      const timelines = state.timelines.filter(
        (t) => t.title && t.start && t.end,
      );
      const heatmap = state.heatmap
        .map((h) => ({
          time: Number(h.time),
          value: Number(h.value),
        }))
        .filter((h) => !Number.isNaN(h.time) && !Number.isNaN(h.value));

      return {
        type: "Video",
        title,
        description,
        order,
        video: {
          source: state.videoSource?.url,
          playlist: state.videoPlaylist.trim() || undefined,
          thumbnail: state.videoThumbnail?.url,
          materials: state.videoMaterials,
          subtitles: subtitles.length ? subtitles : undefined,
          transcriptions: transcriptions.length ? transcriptions : undefined,
        },
        timelines: timelines.length ? timelines : undefined,
        heatmap: heatmap.length ? heatmap : undefined,
      };
    }
    case "Text":
      return {
        type: "Text",
        title,
        order,
        textUrl: state.textUrl.trim(),
        markdownUrl,
      };
    case "Quiz":
      return {
        type: "Quiz",
        title,
        description,
        order,
        quizUrl: state.quizUrl.trim(),
        markdownUrl,
        attempts: state.attempts ? Number(state.attempts) : undefined,
      };
    case "Capstone":
      return {
        type: "Capstone",
        title,
        description,
        order,
        markdownUrl,
        capstone: {
          configUrl: state.capstoneConfig?.url,
          attachments: state.capstoneAttachments,
        },
      };
    case "Supplementary":
      return {
        type: "Supplementary",
        title,
        description,
        order,
        markdownUrl,
        supplements: state.supplements,
      };
    case "Other":
      return {
        type: "Other",
        title,
        description,
        order,
        markdownUrl,
        others: state.others,
      };
  }
}

export function buildUpdatePayload(state: FormState): UpdateContentInput {
  const title = state.title.trim();
  const order = state.order ? Number(state.order) : undefined;
  const description = state.description.trim() || null;
  const markdownUrl = state.markdownUrl.trim() || null;
  const payload: UpdateContentInput = {
    title: title || undefined,
    description:
      state.type === "Text" || state.type === "Quiz" ? undefined : description,
    order,
  };
  switch (state.type) {
    case "Video": {
      const subtitles = Object.entries(state.videoSubtitles).map(
        ([language, url]) => ({ language, url }),
      );
      const transcriptions = Object.entries(state.videoTranscriptions).map(
        ([language, url]) => ({ language, url }),
      );
      const timelines = state.timelines.filter(
        (t) => t.title && t.start && t.end,
      );
      const heatmap = state.heatmap
        .map((h) => ({
          time: Number(h.time),
          value: Number(h.value),
        }))
        .filter((h) => !Number.isNaN(h.time) && !Number.isNaN(h.value));
      payload.description = description;
      payload.video = {
        source: state.videoSource?.url ?? null,
        playlist: state.videoPlaylist.trim() || null,
        thumbnail: state.videoThumbnail?.url ?? null,
        thumbnailSize: state.videoThumbnail?.size
          ? Number(state.videoThumbnail.size)
          : null,
        materials: state.videoMaterials,
        subtitles: subtitles.length ? subtitles : [],
        transcriptions: transcriptions.length ? transcriptions : [],
      };
      payload.timelines = timelines;
      payload.heatmap = heatmap;
      break;
    }
    case "Text":
      payload.description = undefined;
      payload.textUrl = state.textUrl.trim() || null;
      payload.markdownUrl = markdownUrl;
      break;
    case "Quiz":
      payload.description = undefined;
      payload.quizUrl = state.quizUrl.trim() || null;
      payload.markdownUrl = markdownUrl;
      payload.attempts = state.attempts ? Number(state.attempts) : null;
      break;
    case "Capstone":
      payload.description = description;
      payload.markdownUrl = markdownUrl;
      payload.capstone = {
        configUrl: state.capstoneConfig?.url ?? null,
        attachments: state.capstoneAttachments,
      };
      break;
    case "Supplementary":
      payload.description = description;
      payload.markdownUrl = markdownUrl;
      payload.supplements = state.supplements;
      break;
    case "Other":
      payload.description = description;
      payload.markdownUrl = markdownUrl;
      payload.others = state.others;
      break;
  }
  return payload;
}

export function useContentFormState(initial: FormState) {
  const [state, setState] = useState<FormState>(initial);
  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setState((prev) => ({ ...prev, [key]: value }));
  }
  function reset(next: FormState) {
    setState(next);
  }
  return { state, update, reset, setState };
}

// ──────────────────────────────────────────
// Quiz resolution: draft → JSON → R2 upload
// ──────────────────────────────────────────

type UploadFn = (
  file: File,
  opts: { kind: "quiz-json" },
) => Promise<{ url: string } | null>;

export async function resolveQuizUrl(
  state: FormState,
  uploadFile: UploadFn,
  setJsonError: (msg: string) => void,
): Promise<string | false | undefined> {
  if (state.type !== "Quiz") return undefined;

  if (state.quizMode === "manual") {
    const result = buildQuizJson(state.quizMeta, state.quizQuestions);
    if (!result.ok || !result.json) {
      setJsonError(
        result.errors[0]?.message ??
          "Quiz is incomplete; fix the errors and try again.",
      );
      toast.error("Fix quiz errors before saving");
      return false;
    }
    return uploadQuizJsonFile(state, result.json, uploadFile);
  }

  // JSON mode: textarea takes precedence over FilePicker/URL when present
  const trimmed = state.quizJsonText.trim();
  if (trimmed.length > 0) {
    const parsed = validateQuizJsonString(trimmed);
    if (!parsed.ok || !parsed.data) {
      setJsonError(parsed.error ?? "Invalid quiz JSON");
      toast.error(parsed.error ?? "Invalid quiz JSON");
      return false;
    }
    return uploadQuizJsonFile(state, parsed.data, uploadFile);
  }

  return state.quizUrl.trim() || undefined;
}

async function uploadQuizJsonFile(
  state: FormState,
  json: { title: string },
  uploadFile: UploadFn,
): Promise<string | false> {
  const slug =
    state.title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") ||
    json.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") ||
    "quiz";
  const file = new File([JSON.stringify(json, null, 2)], `${slug}.json`, {
    type: "application/json",
  });
  const uploaded = await uploadFile(file, { kind: "quiz-json" });
  if (!uploaded) return false;
  return uploaded.url;
}

// ──────────────────────────────────────────
// Form body — used both in the dialog and inline
// ──────────────────────────────────────────

export interface ContentFormBodyProps {
  state: FormState;
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onRemoveUpload?: (file: FileDescriptor) => void;
  isEditing: boolean;
  showTypeSelector: boolean;
  onSubmit: () => void;
  isPending: boolean;
  submitLabel?: string;
  footer?: React.ReactNode;
  hideFooter?: boolean;
}

export function ContentFormBody({
  state,
  update,
  onRemoveUpload,
  isEditing,
  showTypeSelector,
  onSubmit,
  isPending,
  submitLabel,
  footer,
  hideFooter,
}: ContentFormBodyProps) {
  const renderTypeFields = () => {
    switch (state.type) {
      case "Video":
        return (
          <VideoFields
            state={state}
            update={update}
            onRemoveUpload={onRemoveUpload}
          />
        );
      case "Text":
        return (
          <TextFields
            state={state}
            update={update}
            onRemoveUpload={onRemoveUpload}
          />
        );
      case "Quiz":
        return (
          <QuizFields
            state={state}
            update={update}
            onRemoveUpload={onRemoveUpload}
          />
        );
      case "Capstone":
        return (
          <CapstoneFields
            state={state}
            update={update}
            onRemoveUpload={onRemoveUpload}
          />
        );
      case "Supplementary":
        return (
          <SupplementaryFields
            state={state}
            update={update}
            onRemoveUpload={onRemoveUpload}
          />
        );
      case "Other":
        return (
          <OtherFields
            state={state}
            update={update}
            onRemoveUpload={onRemoveUpload}
          />
        );
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-4"
    >
      {showTypeSelector && (
        <div className="space-y-2">
          <Label htmlFor="content-type">Type</Label>
          <Select
            value={state.type}
            onValueChange={(v) => update("type", v as ContentType)}
            disabled={isEditing}
          >
            <SelectTrigger id="content-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {contentTypes.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="content-title">Title</Label>
          <Input
            id="content-title"
            value={state.title}
            onChange={(e) => update("title", e.target.value)}
            placeholder="Introduction to Hooks"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="content-order">Order (optional)</Label>
          <Input
            id="content-order"
            type="number"
            min={0}
            value={state.order}
            onChange={(e) => update("order", e.target.value)}
            placeholder="Auto"
          />
        </div>
      </div>

      {state.type !== "Text" && state.type !== "Quiz" && (
        <div className="space-y-2">
          <Label htmlFor="content-description">Description</Label>
          {state.type === "Capstone" ||
          state.type === "Supplementary" ||
          state.type === "Other" ? (
            <RichDescriptionField
              value={state.description}
              onChange={(v) => update("description", v)}
              id="content-description"
              placeholder="Write a description, or load from a markdown file / URL…"
              rows={8}
            />
          ) : (
            <Textarea
              id="content-description"
              value={state.description}
              onChange={(e) => update("description", e.target.value)}
              placeholder="Optional description (markdown supported)"
              rows={3}
            />
          )}
        </div>
      )}

      {state.type !== "Video" && (
        <MarkdownDescriptionFields
          state={state}
          update={update}
          onRemoveUpload={onRemoveUpload}
        />
      )}

      {renderTypeFields()}

      {!hideFooter &&
        (footer ?? (
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="submit" disabled={isPending}>
              {isPending
                ? "Saving..."
                : (submitLabel ??
                  (isEditing ? "Save Changes" : "Create Content"))}
            </Button>
          </div>
        ))}
    </form>
  );
}

// ──────────────────────────────────────────
// Per-type field components
// ──────────────────────────────────────────

interface FieldProps {
  state: FormState;
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onRemoveUpload?: (file: FileDescriptor) => void;
}

function MarkdownDescriptionFields({
  state,
  update,
  onRemoveUpload,
}: FieldProps) {
  const editorHasContent = state.markdownEditor.trim().length > 0;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Markdown description</CardTitle>
        <CardDescription>
          {editorHasContent
            ? "Editor content will be uploaded as a .md file in storage on save."
            : "Optional rich description shown to learners when they click this content. Written in markdown, stored in R2."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <MarkdownTextEditor
          value={state.markdownEditor}
          onChange={(next) => {
            update("markdownEditor", next);
            if (next.length > 0 && state.markdownUrl) {
              update("markdownUrl", "");
            }
          }}
          id="content-markdown-editor"
          placeholder="# Description&#10;&#10;Write the markdown learners will see when they open this content."
          rows={12}
        />
        <div className="relative">
          <div className="absolute inset-0 flex items-center" aria-hidden>
            <span className="w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-2 text-muted-foreground">
              or use an existing file
            </span>
          </div>
        </div>
        <FilePicker
          label="Markdown file"
          description="Upload a .md file to store in R2."
          kind="content-markdown"
          accept=".md,text/markdown"
          value={
            state.markdownUrl && !editorHasContent
              ? {
                  filename: "Markdown description",
                  size: "0",
                  filetype: "text/markdown",
                  url: state.markdownUrl,
                }
              : null
          }
          onChange={(f) => {
            update("markdownUrl", f?.url ?? "");
            if (f?.url) update("markdownEditor", "");
          }}
          onRemove={onRemoveUpload}
          disabled={editorHasContent}
        />
        <div className="space-y-2">
          <Label htmlFor="content-markdown-url">
            or paste an existing markdown URL
          </Label>
          <Input
            id="content-markdown-url"
            value={editorHasContent ? "" : state.markdownUrl}
            onChange={(e) => {
              update("markdownUrl", e.target.value);
              if (e.target.value) update("markdownEditor", "");
            }}
            placeholder="https://... description .md URL"
            disabled={editorHasContent}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function VideoFields({ state, update, onRemoveUpload }: FieldProps) {
  return (
    <Tabs defaultValue="media" className="w-full">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="media" className="cursor-pointer">
          Media
        </TabsTrigger>
        <TabsTrigger value="extras" className="cursor-pointer">
          Extras
        </TabsTrigger>
        <TabsTrigger value="timeline" className="cursor-pointer">
          Timeline
        </TabsTrigger>
      </TabsList>

      <TabsContent value="media" className="space-y-4 pt-2">
        <SourceVideoDisplay
          source={state.videoSource}
          playlist={state.videoPlaylist}
        />
        <div className="space-y-2">
          <Label htmlFor="video-playlist">HLS playlist URL (optional)</Label>
          <Input
            id="video-playlist"
            value={state.videoPlaylist}
            onChange={(e) => update("videoPlaylist", e.target.value)}
            placeholder="https://cdn.example.com/.../playlist.m3u8"
          />
        </div>
        <ThumbnailField
          value={state.videoThumbnail}
          onChange={(f) => update("videoThumbnail", f)}
          onRemove={onRemoveUpload}
        />
      </TabsContent>

      <TabsContent value="extras" className="space-y-4 pt-2">
        <FileListPicker
          label="Video materials"
          description="PDFs, source code, etc. attached to the video."
          kind="video-material"
          accept="*/*"
          files={state.videoMaterials}
          onChange={(f) => update("videoMaterials", f)}
          onRemove={onRemoveUpload}
        />
        <LanguageMapPicker
          label="Subtitles"
          description="Upload .vtt files keyed by language code (hi, en, ...)."
          kind="subtitle"
          accept=".vtt,text/vtt"
          value={state.videoSubtitles}
          onChange={(v) => update("videoSubtitles", v)}
          onRemove={onRemoveUpload}
        />
        <LanguageMapPicker
          label="Transcriptions"
          description="Full transcript .txt files keyed by language code."
          kind="transcription"
          accept=".txt,text/plain"
          value={state.videoTranscriptions}
          onChange={(v) => update("videoTranscriptions", v)}
          onRemove={onRemoveUpload}
        />
      </TabsContent>

      <TabsContent value="timeline" className="space-y-4 pt-2">
        <TimelineEditor
          timelines={state.timelines}
          onChange={(t) => update("timelines", t)}
        />
        <HeatmapEditor
          heatmap={state.heatmap}
          onChange={(h) => update("heatmap", h)}
        />
      </TabsContent>
    </Tabs>
  );
}

function TimelineEditor({
  timelines,
  onChange,
}: {
  timelines: TimelineInput[];
  onChange: (t: TimelineInput[]) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Timeline chapters</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange([
              ...timelines,
              { title: "", start: "00:00:00", end: "00:00:00" },
            ])
          }
        >
          <Plus className="mr-1 size-3" /> Add
        </Button>
      </div>
      {timelines.length === 0 ? (
        <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
          No timeline chapters yet.
        </p>
      ) : (
        <div className="space-y-2">
          {timelines.map((t, idx) => (
            <div
              key={idx}
              className="grid grid-cols-[1fr_120px_120px_40px] items-center gap-2"
            >
              <Input
                value={t.title}
                onChange={(e) =>
                  onChange(
                    timelines.map((row, i) =>
                      i === idx ? { ...row, title: e.target.value } : row,
                    ),
                  )
                }
                placeholder="Chapter title"
              />
              <Input
                value={t.start}
                onChange={(e) =>
                  onChange(
                    timelines.map((row, i) =>
                      i === idx ? { ...row, start: e.target.value } : row,
                    ),
                  )
                }
                placeholder="00:00:00"
              />
              <Input
                value={t.end}
                onChange={(e) =>
                  onChange(
                    timelines.map((row, i) =>
                      i === idx ? { ...row, end: e.target.value } : row,
                    ),
                  )
                }
                placeholder="00:00:00"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onChange(timelines.filter((_, i) => i !== idx))}
              >
                <X className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function HeatmapEditor({
  heatmap,
  onChange,
}: {
  heatmap: { time: string; value: string }[];
  onChange: (h: { time: string; value: string }[]) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Heatmap entries</Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onChange([...heatmap, { time: "0", value: "0" }])}
        >
          <Plus className="mr-1 size-3" /> Add
        </Button>
      </div>
      {heatmap.length === 0 ? (
        <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
          No heatmap entries yet.
        </p>
      ) : (
        <div className="space-y-2">
          {heatmap.map((h, idx) => (
            <div
              key={idx}
              className="grid grid-cols-[120px_120px_40px] items-center gap-2"
            >
              <Input
                type="number"
                value={h.time}
                onChange={(e) =>
                  onChange(
                    heatmap.map((row, i) =>
                      i === idx ? { ...row, time: e.target.value } : row,
                    ),
                  )
                }
                placeholder="Seconds"
              />
              <Input
                type="number"
                value={h.value}
                onChange={(e) =>
                  onChange(
                    heatmap.map((row, i) =>
                      i === idx ? { ...row, value: e.target.value } : row,
                    ),
                  )
                }
                placeholder="Intensity"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => onChange(heatmap.filter((_, i) => i !== idx))}
              >
                <X className="size-4 text-destructive" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TextFields({ state, update, onRemoveUpload }: FieldProps) {
  const editorHasContent = state.textEditor.trim().length > 0;
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="text-editor">Markdown editor</Label>
        <Textarea
          id="text-editor"
          value={state.textEditor}
          onChange={(e) => update("textEditor", e.target.value)}
          placeholder="# Heading&#10;&#10;Write your content in **markdown**..."
          rows={12}
          className="font-mono text-sm"
          disabled={!!state.textUrl && !editorHasContent}
        />
        <p className="text-xs text-muted-foreground">
          {editorHasContent
            ? "Editor content will be uploaded as a .md file on save."
            : "Write markdown directly, or use the file upload / URL below."}
        </p>
      </div>
      <div className="relative">
        <div className="absolute inset-0 flex items-center" aria-hidden>
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">
            or use a file
          </span>
        </div>
      </div>
      <FilePicker
        label="Markdown file"
        description="Upload the markdown file for this text content."
        kind="text-markdown"
        accept=".md,text/markdown"
        value={
          state.textUrl && !editorHasContent
            ? {
                filename: "Text content",
                size: "0",
                filetype: "text/markdown",
                url: state.textUrl,
              }
            : null
        }
        onChange={(f) => update("textUrl", f?.url ?? "")}
        onRemove={onRemoveUpload}
        disabled={editorHasContent}
      />
      <div className="space-y-2">
        <Label htmlFor="text-url">or paste markdown URL</Label>
        <Input
          id="text-url"
          value={editorHasContent ? "" : state.textUrl}
          onChange={(e) => update("textUrl", e.target.value)}
          placeholder="https://..."
          disabled={editorHasContent}
        />
      </div>
    </div>
  );
}

function QuizFields({ state, update, onRemoveUpload }: FieldProps) {
  const setMode = (mode: "manual" | "json") => update("quizMode", mode);
  const setMeta = (meta: QuizDraftMeta) => update("quizMeta", meta);
  const setQuestions = (q: QuizDraftQuestions) => update("quizQuestions", q);
  const setJsonText = (text: string) => {
    update("quizJsonText", text);
    update("quizJsonError", "");
  };
  const [demoCopied, setDemoCopied] = useState(false);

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

  function handleFormatJson() {
    const result = validateQuizJsonString(state.quizJsonText);
    if (result.ok && result.data) {
      update("quizJsonText", JSON.stringify(result.data, null, 2));
      update("quizJsonError", "");
    } else {
      update("quizJsonError", result.error ?? "Invalid JSON");
    }
  }

  function handleLoadJsonToManual() {
    const result = validateQuizJsonString(state.quizJsonText);
    if (!result.ok || !result.data) {
      update("quizJsonError", result.error ?? "Invalid JSON");
      return;
    }
    const draft = jsonToQuizDraft(result.data);
    update("quizMeta", draft.meta);
    update("quizQuestions", draft.questions);
    update("quizJsonError", "");
    setMode("manual");
  }

  return (
    <div className="space-y-4">
      <Tabs
        value={state.quizMode}
        onValueChange={(v) => setMode(v as "manual" | "json")}
      >
        <TabsList className="h-7 w-fit p-0.5">
          <TabsTrigger
            value="manual"
            className="cursor-pointer px-2 py-0.5 text-xs"
          >
            <ListChecks className="size-3" /> Build
          </TabsTrigger>
          <TabsTrigger
            value="json"
            className="cursor-pointer px-2 py-0.5 text-xs"
          >
            <FileJson className="size-3" /> JSON
          </TabsTrigger>
        </TabsList>
        <TabsContent value="manual" className="pt-4">
          <QuizManualEditor
            meta={state.quizMeta}
            questions={state.quizQuestions}
            onMetaChange={setMeta}
            onQuestionsChange={setQuestions}
          />
          <p className="mt-3 text-xs text-muted-foreground">
            The form converts your questions to a quiz JSON file and uploads it
            to storage on save.
          </p>
        </TabsContent>
        <TabsContent value="json" className="space-y-4 pt-4">
          <FilePicker
            label="Quiz JSON"
            description="Upload the quiz definition as a JSON file."
            kind="quiz-json"
            accept=".json,application/json"
            value={
              state.quizUrl
                ? {
                    filename: "Quiz JSON",
                    size: "0",
                    filetype: "application/json",
                    url: state.quizUrl,
                  }
                : null
            }
            onChange={(f) => update("quizUrl", f?.url ?? "")}
            onRemove={onRemoveUpload}
          />
          <div className="space-y-2">
            <Label htmlFor="quiz-url">or paste existing quiz URL</Label>
            <Input
              id="quiz-url"
              value={state.quizUrl}
              onChange={(e) => update("quizUrl", e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="relative">
            <div className="absolute inset-0 flex items-center" aria-hidden>
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                or paste JSON directly
              </span>
            </div>
          </div>
          <QuizJsonEditor
            value={state.quizJsonText}
            onChange={setJsonText}
            error={state.quizJsonError}
            onFormat={handleFormatJson}
            onCopyDemo={handleCopyDemo}
            demoCopied={demoCopied}
          />
          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLoadJsonToManual}
              disabled={!state.quizJsonText.trim()}
            >
              <Clipboard className="mr-1 size-3" />
              Load into manual editor
            </Button>
          </div>
        </TabsContent>
      </Tabs>

      <div className="space-y-2">
        <Label htmlFor="quiz-attempts">Max attempts (optional)</Label>
        <Input
          id="quiz-attempts"
          type="number"
          min={1}
          value={state.attempts}
          onChange={(e) => update("attempts", e.target.value)}
          placeholder="Unlimited"
        />
      </div>
    </div>
  );
}

function CapstoneFields({ state, update, onRemoveUpload }: FieldProps) {
  return (
    <div className="space-y-4">
      <FilePicker
        label="Capstone config (markdown)"
        description="Describe the capstone in markdown."
        kind="capstone-config"
        accept=".md,text/markdown"
        value={state.capstoneConfig}
        onChange={(f) => update("capstoneConfig", f)}
        onRemove={onRemoveUpload}
      />
      <FileListPicker
        label="Attachments"
        description="ZIP, PDF, or CSV files for the capstone."
        kind="attachment"
        accept=".zip,.pdf,.csv,application/zip,application/pdf,text/csv"
        files={state.capstoneAttachments}
        onChange={(f) => update("capstoneAttachments", f)}
        onRemove={onRemoveUpload}
      />
    </div>
  );
}

function SupplementaryFields({ state, update, onRemoveUpload }: FieldProps) {
  return (
    <div className="space-y-4">
      <FileListPicker
        label="Supplement files"
        description="PDFs, documents, images, etc."
        kind="supplement"
        accept="*/*"
        files={state.supplements}
        onChange={(f) => update("supplements", f)}
        onRemove={onRemoveUpload}
      />
    </div>
  );
}

function OtherFields({ state, update, onRemoveUpload }: FieldProps) {
  return (
    <div className="space-y-4">
      <FileListPicker
        label="Other files"
        description="Any file type."
        kind="other"
        accept="*/*"
        files={state.others}
        onChange={(f) => update("others", f)}
        onRemove={onRemoveUpload}
      />
    </div>
  );
}

function SourceVideoDisplay({
  source,
  playlist,
}: {
  source: FileDescriptor | null;
  playlist: string;
}) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">Source video</div>
      <p className="text-xs text-muted-foreground">
        Source video can&apos;t be changed after creation. Add a new video
        content to replace it.
      </p>
      {source ? (
        <div className="flex items-center gap-2 rounded-md border bg-muted/30 p-2">
          <Video className="size-4 shrink-0 text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{source.filename}</p>
            <p className="truncate text-xs text-muted-foreground">
              {(Number(source.size) / (1024 * 1024)).toFixed(2)} MB ·{" "}
              {source.filetype}
              {playlist && " · HLS ready"}
            </p>
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
          No source video uploaded.
        </div>
      )}
    </div>
  );
}

function ThumbnailField({
  value,
  onChange,
  onRemove,
}: {
  value: FileDescriptor | null;
  onChange: (file: FileDescriptor | null) => void;
  onRemove?: (file: FileDescriptor) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const { upload, progress, uploading } = useFileUpload();
  const ensuredRef = useRef<Set<string>>(new Set());
  const [imgSrc, setImgSrc] = useState<string | null>(value?.url ?? null);

  useEffect(() => {
    setImgSrc(value?.url ?? null);
  }, [value?.url]);

  async function handleSelect(file: File) {
    const result = await upload(file, { kind: "video-thumbnail" });
    if (result) {
      onChange({ ...result, size: String(result.size) });
    }
  }

  function handleRemove() {
    if (value && onRemove) {
      onRemove(value);
    }
    onChange(null);
  }

  async function handleImgError() {
    if (!value?.url || ensuredRef.current.has(value.url)) return;
    ensuredRef.current.add(value.url);
    try {
      const { publicUrl } = await api("/admin/uploads/ensure").post<{
        publicUrl: string;
      }>({ url: value.url });
      setImgSrc(
        `${publicUrl}${publicUrl.includes("?") ? "&" : "?"}t=${Date.now()}`,
      );
    } catch (err) {
      console.error("[thumbnail] ensure failed", err);
    }
  }

  return (
    <div className="space-y-2">
      <div className="text-sm font-medium">Thumbnail</div>
      <p className="text-xs text-muted-foreground">
        Cover image for the video.
      </p>
      {value && imgSrc ? (
        <div className="group relative aspect-video w-full max-w-xs overflow-hidden rounded-md border bg-muted">
          <Image
            src={imgSrc}
            alt="Thumbnail"
            fill
            sizes="(max-width: 768px) 100vw, 320px"
            unoptimized
            className="object-cover"
            onError={handleImgError}
          />
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-2 py-1.5 text-xs text-white">
            <span className="font-medium">
              {Number(value.size) > 0
                ? `${(Number(value.size) / 1024).toFixed(1)} KB`
                : "Size unknown"}
            </span>
            <Button
              type="button"
              variant="destructive"
              size="icon-sm"
              onClick={handleRemove}
              aria-label="Remove thumbnail"
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
          {uploading && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40">
              <div className="flex w-2/3 flex-col items-center gap-2 text-white">
                <Loader2 className="size-5 animate-spin" />
                <Progress value={progress} className="h-1.5" />
              </div>
            </div>
          )}
        </div>
      ) : (
        <label
          htmlFor="thumbnail-upload"
          className="flex aspect-video w-full max-w-xs cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed bg-muted/20 text-sm text-muted-foreground transition-colors hover:bg-muted/40"
        >
          <Upload className="size-6" />
          <span>Click to upload thumbnail</span>
          <span className="text-xs">PNG, JPG, WebP</span>
          <input
            ref={inputRef}
            id="thumbnail-upload"
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleSelect(file);
              e.target.value = "";
            }}
            className="sr-only"
          />
        </label>
      )}
    </div>
  );
}

// ──────────────────────────────────────────
// Dialog wrapper (for edit + the original add flow)
// ──────────────────────────────────────────

interface ContentFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  content?: ContentItem | null;
  onSubmit: (data: CreateContentInput) => void;
  onUpdate?: (data: UpdateContentInput) => void;
  isPending: boolean;
  defaultType?: ContentType;
  showTypeSelector?: boolean;
}

export function ContentForm({
  open,
  onOpenChange,
  content,
  onSubmit,
  onUpdate,
  isPending,
  defaultType,
  showTypeSelector,
}: ContentFormProps) {
  const isEditing = Boolean(content);
  const resolvedShowTypeSelector =
    showTypeSelector ?? (isEditing ? false : true);
  const { state, update, setState } = useContentFormState(
    buildInitialFormState(content, defaultType),
  );
  const deleteUpload = useDeleteUpload();
  const { upload: uploadFile } = useFileUpload();
  const [editorUploading, setEditorUploading] = useState(false);

  useEffect(() => {
    setState(buildInitialFormState(content, defaultType));
  }, [content, defaultType, setState]);

  function handleRemoveUpload(file: FileDescriptor) {
    deleteUpload.mutate(file.url);
  }

  async function handleSubmit() {
    if (isPending || editorUploading) return;

    let textUrl = state.textUrl;
    if (state.type === "Text" && state.textEditor.trim().length > 0) {
      setEditorUploading(true);
      try {
        const slug =
          state.title
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") || "text-content";
        const filename = `${slug}.md`;
        const file = new File([state.textEditor], filename, {
          type: "text/markdown",
        });
        const uploaded = await uploadFile(file, { kind: "text-markdown" });
        if (!uploaded) return;
        textUrl = uploaded.url;
      } finally {
        setEditorUploading(false);
      }
    }

    let quizUrl = state.quizUrl;
    if (state.type === "Quiz") {
      setEditorUploading(true);
      try {
        const resolved = await resolveQuizUrl(state, uploadFile, (msg) => {
          update("quizJsonError", msg);
        });
        if (resolved === false) return;
        if (typeof resolved === "string") quizUrl = resolved;
      } finally {
        setEditorUploading(false);
      }
    }

    const stateWithUrl: FormState = { ...state, textUrl, quizUrl };
    if (isEditing) {
      onUpdate?.(buildUpdatePayload(stateWithUrl));
      return;
    }
    const data = buildPayload(stateWithUrl);
    if (data) onSubmit(data);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>
              {isEditing ? "Edit Content" : "Add Content"}
            </DialogTitle>
            {isEditing && content && (
              <Badge variant="secondary" className="text-xs">
                {content.type}
              </Badge>
            )}
          </div>
          <DialogDescription>
            {isEditing
              ? "Update the content item. Type cannot be changed after creation."
              : "Choose a content type and fill in the details."}
          </DialogDescription>
        </DialogHeader>
        <ContentFormBody
          state={state}
          update={update}
          onRemoveUpload={handleRemoveUpload}
          isEditing={isEditing}
          showTypeSelector={resolvedShowTypeSelector}
          onSubmit={handleSubmit}
          isPending={isPending || editorUploading}
          footer={
            <DialogFooter>
              <Button type="submit" disabled={isPending || editorUploading}>
                {editorUploading
                  ? "Uploading markdown..."
                  : isPending
                    ? "Saving..."
                    : isEditing
                      ? "Save Changes"
                      : "Create Content"}
              </Button>
            </DialogFooter>
          }
        />
      </DialogContent>
    </Dialog>
  );
}
