"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileText } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { VideoPlayer } from "@/components/video/video-player";
import { type TimelineChapter } from "@/components/video/timeline-chapter-editor";
import { TimelineTrackerBar } from "@/components/video/timeline-tracker-bar";
import {
  TimelineTrackerEditor,
  serializeTimelineChapters,
} from "@/components/video/timeline-tracker-editor";
import { useUpdateTimelines, type TimelineInput } from "@/hooks/use-timelines";
import { NotesPanel } from "@/components/notes-panel";
import type { ContentViewVideo, ContentViewTimeline } from "@/lib/types";

interface VideoContentViewProps {
  contentId: string;
  title: string;
  description: string | null;
  video: ContentViewVideo;
  timelines: ContentViewTimeline[];
  canEditTimestamps: boolean;
}

function humanSize(bytes: number | null | undefined): string {
  if (bytes == null) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function persistedToChapters(
  timelines: ContentViewTimeline[],
): TimelineChapter[] {
  return timelines.map((t) => ({ title: t.title, start: t.start, end: t.end }));
}

export function VideoContentView({
  contentId,
  title,
  description,
  video,
  timelines,
  canEditTimestamps,
}: VideoContentViewProps) {
  const persistedChapters = useMemo(
    () => persistedToChapters(timelines),
    [timelines],
  );

  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const seekRequestRef = useRef<number | null>(null);

  const onTimeUpdate = useCallback((currentMs: number, dMs: number) => {
    setCurrentTimeMs(currentMs);
    setDurationMs(dMs);
  }, []);

  const handleNoteSeek = useCallback((seconds: number) => {
    seekRequestRef.current = seconds;
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      </div>

      <VideoPlayer
        src={video.playlist ?? video.source ?? ""}
        title={title}
        poster={video.thumbnail ?? null}
        sprite={video.sprite ?? null}
        spriteVtt={video.spriteVtt ?? null}
        subtitles={video.subtitles.map((s) => ({
          language: s.language,
          url: s.url,
        }))}
        chapters={persistedChapters}
        onTimeUpdate={onTimeUpdate}
        seekRequestRef={seekRequestRef}
      />

      {canEditTimestamps ? (
        <TimelineEditor
          contentId={contentId}
          persistedChapters={persistedChapters}
          currentTimeMs={currentTimeMs}
          durationMs={durationMs}
          canEdit={canEditTimestamps}
        />
      ) : null}

      {description ? (
        <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
          {description}
        </p>
      ) : null}

      {video.materials.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Materials</h2>
          <ul className="space-y-2">
            {video.materials.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-3 rounded-md border bg-card p-3"
              >
                <div className="flex size-9 items-center justify-center rounded-md bg-muted">
                  <FileText className="size-4 text-muted-foreground" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {m.filename ?? "Untitled file"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {[m.filetype, humanSize(m.size ? Number(m.size) : null)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  render={
                    <a href={m.url} target="_blank" rel="noopener noreferrer" />
                  }
                >
                  <Download className="mr-1.5 size-4" />
                  Download
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {video.transcriptions.length > 0 ? (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Transcriptions</h2>
          <ul className="space-y-1 text-sm">
            {video.transcriptions.map((t) => (
              <li key={t.language}>
                <a
                  className="text-primary underline underline-offset-3 hover:text-foreground"
                  href={t.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t.language}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <NotesPanel
        contentId={contentId}
        currentTimeMs={currentTimeMs}
        onSeek={handleNoteSeek}
      />
    </div>
  );
}

function TimelineEditor({
  contentId,
  persistedChapters,
  currentTimeMs,
  durationMs,
  canEdit,
}: {
  contentId: string;
  persistedChapters: TimelineChapter[];
  currentTimeMs: number;
  durationMs: number;
  canEdit: boolean;
}) {
  const [chapters, setChapters] =
    useState<TimelineChapter[]>(persistedChapters);
  // ``savedChapters`` tracks the last payload that was successfully
  // persisted to the server. It's the baseline ``isDirty`` compares
  // against, separate from ``persistedChapters`` (the SSR seed), so
  // that the editor stays "Saved" between the moment the PATCH
  // returns 200 and the moment ``router.refresh()`` re-fetches the
  // page and the ``useEffect`` below resyncs both states.
  const [savedChapters, setSavedChapters] =
    useState<TimelineChapter[]>(persistedChapters);
  const router = useRouter();
  useEffect(() => {
    setChapters(persistedChapters);
    setSavedChapters(persistedChapters);
  }, [persistedChapters]);

  const isDirty =
    serializeTimelineChapters(chapters) !==
    serializeTimelineChapters(savedChapters);

  const updateTimelines = useUpdateTimelines(contentId);

  const handlePersist = (next: TimelineChapter[]) => {
    const payload: TimelineInput[] = next.map((c) => ({
      title: c.title,
      start: c.start,
      end: c.end,
    }));
    updateTimelines.mutate(payload, {
      onSuccess: () => {
        setChapters(next);
        setSavedChapters(next);
        // Re-fetch the page so the chapter list, video cuts bar,
        // and player marker data reflect the just-persisted state.
        router.refresh();
      },
    });
  };

  return (
    <div className="space-y-4 rounded-lg border border-dashed border-primary/40 bg-primary/5 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-primary">
          Timestamp editor
        </h2>
        <span className="text-[11px] text-muted-foreground">
          Maintainer only
        </span>
      </div>
      <TimelineTrackerBar
        currentTimeMs={currentTimeMs}
        durationMs={durationMs}
        canEdit={canEdit}
        onAdd={(chapter) => setChapters((prev) => [...prev, chapter])}
      />
      <TimelineTrackerEditor
        chapters={chapters}
        currentTimeMs={currentTimeMs}
        onChange={setChapters}
        onPersist={handlePersist}
        isSaving={updateTimelines.isPending}
        isDirty={isDirty}
      />
    </div>
  );
}
