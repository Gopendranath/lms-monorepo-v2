"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  File as FileIcon,
  Film,
  Music,
  Subtitles,
  Type,
} from "lucide-react";
import { buttonVariants } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import { Card, CardContent } from "@lms/ui/components/card";
import { Separator } from "@lms/ui/components/separator";
import { Skeleton } from "@lms/ui/components/skeleton";
import { PageHeader } from "@/components/page-header";
import { useContent, useUpdateContent } from "@/hooks/use-contents";
import type { ContentItem } from "@/hooks/use-contents";
import { VideoPlayer } from "@/components/video/video-player";
import {
  TimelineCutsBar,
  type TimelineChapter,
} from "@/components/video/timeline-chapter-editor";
import { TimelineTrackerBar } from "@/components/video/timeline-tracker-bar";
import {
  TimelineTrackerEditor,
  serializeTimelineChapters,
} from "@/components/video/timeline-tracker-editor";

interface ViewContentClientProps {
  courseId: string;
  sectionId: string;
  initialContent: ContentItem;
}

export function ViewContentClient({
  courseId,
  sectionId,
  initialContent,
}: ViewContentClientProps) {
  const { data: content } = useContent(
    courseId,
    sectionId,
    initialContent.id,
    initialContent,
  );
  const item = content ?? initialContent;

  return (
    <div className="space-y-6">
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
        title={item.title}
        description={item.description ?? undefined}
      >
        <Badge variant="outline">{item.type}</Badge>
      </PageHeader>

      {item.type === "Video" ? (
        <VideoContentView
          content={item}
          courseId={courseId}
          sectionId={sectionId}
        />
      ) : (
        <UnsupportedTypeView type={item.type} />
      )}
    </div>
  );
}

function VideoPlayerBlock({
  content,
  courseId,
  sectionId,
}: {
  content: ContentItem;
  courseId: string;
  sectionId: string;
}) {
  const video = content.video;
  const subtitles = video?.subtitles ?? [];
  const persistedChapters: TimelineChapter[] = useMemo(
    () =>
      (content.timelines ?? []).map((t) => ({
        title: t.title,
        start: t.start,
        end: t.end,
      })),
    [content.timelines],
  );

  const [chapters, setChapters] =
    useState<TimelineChapter[]>(persistedChapters);

  // Re-seed local draft when the upstream chapters change (e.g. after
  // a successful save invalidates the content query).
  useEffect(() => {
    setChapters(persistedChapters);
  }, [persistedChapters]);

  const isDirty =
    serializeTimelineChapters(chapters) !==
    serializeTimelineChapters(persistedChapters);

  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const seekRequestRef = useRef<number | null>(null);

  const updateContent = useUpdateContent(courseId, sectionId);

  const handlePersist = (next: TimelineChapter[]) => {
    updateContent.mutate({
      contentId: content.id,
      data: { timelines: next },
    });
  };

  return (
    <div className="space-y-4">
      <VideoPlayer
        src={video?.playlist ?? ""}
        title={content.title}
        poster={video?.thumbnail ?? null}
        sprite={video?.sprite ?? null}
        spriteVtt={video?.spriteVtt ?? null}
        subtitles={subtitles.map((s) => ({
          language: s.language,
          url: s.url,
        }))}
        chapters={chapters}
        onTimeUpdate={(t, d) => {
          setCurrentTimeMs(t);
          setDurationMs(d);
        }}
        seekRequestRef={seekRequestRef}
      />
      <TimelineTrackerBar
        currentTimeMs={currentTimeMs}
        durationMs={durationMs}
        onAdd={(chapter) => setChapters((prev) => [...prev, chapter])}
      />
      <TimelineCutsBar
        chapters={chapters}
        currentTimeMs={currentTimeMs}
        durationMs={durationMs}
        onSeek={(seconds) => {
          seekRequestRef.current = seconds;
        }}
      />
      <TimelineTrackerEditor
        chapters={chapters}
        currentTimeMs={currentTimeMs}
        onChange={setChapters}
        onPersist={handlePersist}
        isSaving={updateContent.isPending}
        isDirty={isDirty}
      />
    </div>
  );
}

function VideoContentView({
  content,
  courseId,
  sectionId,
}: {
  content: ContentItem;
  courseId: string;
  sectionId: string;
}) {
  const video = content.video;
  const subtitles = video?.subtitles ?? [];
  const materials = video?.materials ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <VideoPlayerBlock
          content={content}
          courseId={courseId}
          sectionId={sectionId}
        />

        {content.description ? (
          <Card>
            <CardContent className="pt-4">
              <p className="whitespace-pre-line text-sm text-foreground/80">
                {content.description}
              </p>
            </CardContent>
          </Card>
        ) : null}
      </div>

      <aside className="space-y-4">
        <MetaCard
          icon={<Film className="size-4" />}
          label="Source"
          rows={[
            { k: "HLS playlist", v: video?.playlist ? "ready" : "missing" },
            { k: "Thumbnail", v: video?.thumbnail ? "ready" : "missing" },
            { k: "Sprite", v: video?.sprite ? "ready" : "missing" },
            {
              k: "Size",
              v:
                video?.size != null
                  ? `${(video.size / (1024 * 1024)).toFixed(1)} MB`
                  : "—",
            },
          ]}
        />

        <SubtitleCard
          entries={subtitles.map((s) => ({
            language: s.language,
            url: s.url,
          }))}
        />

        <TranscriptionCard
          entries={(video?.transcriptions ?? []).map((t) => ({
            language: t.language,
            url: t.url,
          }))}
        />

        <MaterialsCard
          entries={materials.map((m) => ({
            filename: m.filename,
            size: m.size,
            filetype: m.filetype,
            url: m.url,
          }))}
        />
      </aside>
    </div>
  );
}

interface MetaRow {
  k: string;
  v: string;
}

function MetaCard({
  icon,
  label,
  rows,
}: {
  icon: React.ReactNode;
  label: string;
  rows: MetaRow[];
}) {
  return (
    <Card>
      <CardContent className="space-y-2 pt-4 text-sm">
        <div className="flex items-center gap-2 font-medium">
          {icon}
          {label}
        </div>
        <Separator />
        <dl className="space-y-1">
          {rows.map((r) => (
            <div
              key={r.k}
              className="flex items-baseline justify-between gap-2"
            >
              <dt className="text-muted-foreground">{r.k}</dt>
              <dd className="font-mono text-xs">{r.v}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function SubtitleCard({
  entries,
}: {
  entries: { language: string; url: string }[];
}) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <Card>
      <CardContent className="space-y-2 pt-4 text-sm">
        <div className="flex items-center gap-2 font-medium">
          <Subtitles className="size-4" />
          Subtitles
        </div>
        <Separator />
        <ul className="space-y-1">
          {entries.map((s) => (
            <li
              key={`${s.language}-${s.url}`}
              className="flex items-center justify-between gap-2"
            >
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                {s.language}
              </span>
              <a
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Download className="size-3" />
                Download
              </a>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function TranscriptionCard({
  entries,
}: {
  entries: { language: string; url: string }[];
}) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <Card>
      <CardContent className="space-y-2 pt-4 text-sm">
        <div className="flex items-center gap-2 font-medium">
          <Type className="size-4" />
          Transcripts
        </div>
        <Separator />
        <ul className="space-y-1">
          {entries.map((t) => (
            <li
              key={`${t.language}-${t.url}`}
              className="flex items-center justify-between gap-2"
            >
              <span className="text-xs uppercase tracking-wide text-muted-foreground">
                {t.language}
              </span>
              <a
                href={t.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Download className="size-3" />
                Download
              </a>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function MaterialsCard({
  entries,
}: {
  entries: { filename: string; size: string; filetype: string; url: string }[];
}) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <Card>
      <CardContent className="space-y-2 pt-4 text-sm">
        <div className="flex items-center gap-2 font-medium">
          <FileIcon className="size-4" />
          Materials
        </div>
        <Separator />
        <ul className="space-y-1">
          {entries.map((m) => (
            <li key={m.url} className="flex items-center justify-between gap-2">
              <span className="truncate" title={m.filename}>
                {m.filename}
              </span>
              <a
                href={m.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Download className="size-3" />
                {m.size}
              </a>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function UnsupportedTypeView({ type }: { type: string }) {
  return (
    <Card>
      <CardContent className="space-y-3 pt-4">
        <div className="flex items-center gap-2 text-sm font-medium">
          <Music className="size-4" />
          {type} viewer not implemented
        </div>
        <p className="text-sm text-muted-foreground">
          Only Video content has a viewer right now. The {type.toLowerCase()}{" "}
          editor opens from the section page.
        </p>
        <Skeleton className="h-32 w-full" />
      </CardContent>
    </Card>
  );
}
