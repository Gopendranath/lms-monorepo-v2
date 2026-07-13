"use client";

import { useMemo, useState } from "react";
import { Plus, Save, Scissors, X } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Input } from "@lms/ui/components/input";
import { Label } from "@lms/ui/components/label";
import { Badge } from "@lms/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { cn } from "@lms/ui/lib/utils";

const HHMMSS_RE = /^(\d{2}):(\d{2}):(\d{2})$/;

export function hhmssToSeconds(value: string): number {
  const match = HHMMSS_RE.exec(value.trim());
  if (!match) return 0;
  const [, h, m, s] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

export function secondsToHhmmss(value: number): string {
  if (!Number.isFinite(value) || value < 0) value = 0;
  const total = Math.floor(value);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export interface TimelineChapter {
  title: string;
  start: string;
  end: string;
}

const CUT_PALETTE = [
  "bg-sky-500/70",
  "bg-emerald-500/70",
  "bg-amber-500/70",
  "bg-rose-500/70",
  "bg-violet-500/70",
  "bg-cyan-500/70",
  "bg-fuchsia-500/70",
  "bg-lime-500/70",
];

export function TimelineCutsBar({
  chapters,
  currentTimeMs,
  durationMs,
  onSeek,
}: {
  chapters: TimelineChapter[];
  currentTimeMs: number;
  durationMs: number;
  onSeek: (seconds: number) => void;
}) {
  const durationSec = durationMs > 0 ? durationMs / 1000 : 0;
  const segments = useMemo(() => {
    return chapters
      .map((c, i) => {
        const start = hhmssToSeconds(c.start);
        const end = hhmssToSeconds(c.end);
        if (durationSec <= 0) {
          return null;
        }
        const left = Math.max(0, Math.min(1, start / durationSec));
        const right = Math.max(left, Math.min(1, end / durationSec));
        if (right <= left) {
          return null;
        }
        return {
          index: i,
          title: c.title || `Chapter ${i + 1}`,
          leftPct: left * 100,
          widthPct: (right - left) * 100,
          color: CUT_PALETTE[i % CUT_PALETTE.length],
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [chapters, durationSec]);

  const playheadPct =
    durationSec > 0
      ? Math.max(0, Math.min(100, (currentTimeMs / 1000 / durationSec) * 100))
      : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Scissors className="size-3" /> Timeline cuts
        </span>
        <span>
          {segments.length} cut{segments.length === 1 ? "" : "s"}
        </span>
      </div>
      <div
        role="presentation"
        className="relative h-3 w-full overflow-hidden rounded-full bg-muted"
      >
        {segments.map((s) => (
          <button
            type="button"
            key={`${s.index}-${s.title}`}
            onClick={() => onSeek((s.leftPct / 100) * durationSec)}
            title={`${s.title} — ${secondsToHhmmss(
              (s.leftPct / 100) * durationSec,
            )}`}
            className={cn(
              "absolute inset-y-0 cursor-pointer transition-opacity hover:opacity-100",
              s.color,
              "opacity-90",
            )}
            style={{ left: `${s.leftPct}%`, width: `${s.widthPct}%` }}
            aria-label={`Seek to chapter ${s.title}`}
          />
        ))}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-foreground/80"
          style={{ left: `calc(${playheadPct}% - 1px)` }}
        />
      </div>
      {segments.length > 0 ? (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {segments.map((s) => (
            <span
              key={`label-${s.index}-${s.title}`}
              className="inline-flex items-center gap-1.5"
            >
              <span className={cn("inline-block size-2 rounded-sm", s.color)} />
              <span className="truncate">{s.title}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function TimelineChapterEditor({
  chapters,
  currentTimeMs,
  durationMs,
  onPersist,
  isSaving,
}: {
  chapters: TimelineChapter[];
  currentTimeMs: number;
  durationMs: number;
  onPersist: (next: TimelineChapter[]) => void;
  isSaving: boolean;
}) {
  const [draft, setDraft] = useState<TimelineChapter[]>(chapters);
  const [dirty, setDirty] = useState(false);

  // Re-seed local draft when the canonical chapters change from upstream
  // (e.g. after the server confirms the save).
  const serialized = useMemo(
    () => chapters.map((c) => `${c.title}|${c.start}|${c.end}`).join("\u0001"),
    [chapters],
  );
  useMemo(() => {
    setDraft(chapters);
    setDirty(false);
    // serialized is a stable string of the upstream value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serialized]);

  const updateRow = (idx: number, patch: Partial<TimelineChapter>) => {
    setDraft((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    );
    setDirty(true);
  };

  const removeRow = (idx: number) => {
    setDraft((prev) => prev.filter((_, i) => i !== idx));
    setDirty(true);
  };

  const addRow = () => {
    const fallbackStart = secondsToHhmmss(currentTimeMs / 1000);
    const fallbackEnd = secondsToHhmmss(
      Math.min(durationMs / 1000, currentTimeMs / 1000 + 30),
    );
    setDraft((prev) => [
      ...prev,
      { title: "", start: fallbackStart, end: fallbackEnd },
    ]);
    setDirty(true);
  };

  const captureStart = (idx: number) => {
    updateRow(idx, { start: secondsToHhmmss(currentTimeMs / 1000) });
  };
  const captureEnd = (idx: number) => {
    updateRow(idx, { end: secondsToHhmmss(currentTimeMs / 1000) });
  };

  const sorted = useMemo(
    () =>
      [...draft].sort(
        (a, b) => hhmssToSeconds(a.start) - hhmssToSeconds(b.start),
      ),
    [draft],
  );

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Scissors className="size-4" /> Timeline chapters
          </CardTitle>
          <CardDescription>
            Cuts render as colored segments on the progress bar. Use the capture
            buttons to set start/end from the current playhead.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={dirty ? "default" : "outline"}>
            {dirty ? "Unsaved" : "Saved"}
          </Badge>
          <Button
            type="button"
            size="sm"
            disabled={!dirty || isSaving}
            onClick={() => onPersist(sorted)}
          >
            <Save className="mr-1 size-3" />
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {draft.length === 0 ? (
          <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
            No timeline chapters yet. Add a cut to mark a section of the video —
            it will appear on the progress bar.
          </p>
        ) : (
          <div className="space-y-2">
            {draft.map((row, idx) => (
              <div
                key={`draft-${idx}`}
                className="grid grid-cols-1 items-end gap-2 rounded-md border bg-muted/30 p-2 md:grid-cols-[1fr_140px_140px_auto_auto_auto]"
              >
                <div className="space-y-1">
                  <Label
                    htmlFor={`chapter-title-${idx}`}
                    className="text-[11px] uppercase tracking-wide text-muted-foreground"
                  >
                    Title
                  </Label>
                  <Input
                    id={`chapter-title-${idx}`}
                    value={row.title}
                    onChange={(e) => updateRow(idx, { title: e.target.value })}
                    placeholder="Chapter title"
                  />
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor={`chapter-start-${idx}`}
                    className="text-[11px] uppercase tracking-wide text-muted-foreground"
                  >
                    Start
                  </Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id={`chapter-start-${idx}`}
                      value={row.start}
                      onChange={(e) =>
                        updateRow(idx, { start: e.target.value })
                      }
                      placeholder="00:00:00"
                    />
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="outline"
                      onClick={() => captureStart(idx)}
                      title="Set start to current time"
                      aria-label="Set start to current time"
                    >
                      <Scissors className="size-3" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor={`chapter-end-${idx}`}
                    className="text-[11px] uppercase tracking-wide text-muted-foreground"
                  >
                    End
                  </Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id={`chapter-end-${idx}`}
                      value={row.end}
                      onChange={(e) => updateRow(idx, { end: e.target.value })}
                      placeholder="00:00:00"
                    />
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="outline"
                      onClick={() => captureEnd(idx)}
                      title="Set end to current time"
                      aria-label="Set end to current time"
                    >
                      <Scissors className="size-3" />
                    </Button>
                  </div>
                </div>
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => removeRow(idx)}
                  aria-label={`Remove chapter ${row.title || idx + 1}`}
                  title="Remove chapter"
                >
                  <X className="size-4 text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between pt-1">
          <p className="text-xs text-muted-foreground">
            Sorted by start time on save. Invalid times are ignored by the
            player.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={addRow}>
            <Plus className="mr-1 size-3" /> Add chapter
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
