"use client";

import { useMemo } from "react";
import { Save, Scissors, X } from "lucide-react";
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
import {
  hhmssToSeconds,
  secondsToHhmmss,
  type TimelineChapter,
} from "./timeline-chapter-editor";

const serialize = (arr: TimelineChapter[]): string =>
  arr.map((c) => `${c.title}|${c.start}|${c.end}`).join("\u0001");

export function TimelineTrackerEditor({
  chapters,
  currentTimeMs,
  onChange,
  onPersist,
  isSaving,
  isDirty,
}: {
  chapters: TimelineChapter[];
  currentTimeMs: number;
  onChange: (next: TimelineChapter[]) => void;
  onPersist: (next: TimelineChapter[]) => void;
  isSaving: boolean;
  isDirty: boolean;
}) {
  const sorted = useMemo(
    () =>
      [...chapters].sort(
        (a, b) => hhmssToSeconds(a.start) - hhmssToSeconds(b.start),
      ),
    [chapters],
  );

  const updateRow = (idx: number, patch: Partial<TimelineChapter>) => {
    onChange(chapters.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const removeRow = (idx: number) => {
    onChange(chapters.filter((_, i) => i !== idx));
  };

  const captureStart = (idx: number) => {
    updateRow(idx, { start: secondsToHhmmss(currentTimeMs / 1000) });
  };
  const captureEnd = (idx: number) => {
    updateRow(idx, { end: secondsToHhmmss(currentTimeMs / 1000) });
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <Scissors className="size-4" /> Tracked timeline chapters
          </CardTitle>
          <CardDescription>
            Adjust titles or boundaries captured by the tracker, then save to
            persist.
          </CardDescription>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={isDirty ? "default" : "outline"}>
            {isDirty ? "Unsaved" : "Saved"}
          </Badge>
          <Button
            type="button"
            size="sm"
            disabled={!isDirty || isSaving}
            onClick={() => onPersist(sorted)}
          >
            <Save className="mr-1 size-3" />
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {chapters.length === 0 ? (
          <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
            No tracked chapters yet. Use the tracker above to record one.
          </p>
        ) : (
          <div className="space-y-2">
            {chapters.map((row, idx) => (
              <div
                key={`tracked-${idx}`}
                className="grid grid-cols-1 items-end gap-2 rounded-md border bg-muted/30 p-2 md:grid-cols-[1fr_140px_140px_auto_auto_auto]"
              >
                <div className="space-y-1">
                  <Label
                    htmlFor={`tracked-title-${idx}`}
                    className="text-[11px] uppercase tracking-wide text-muted-foreground"
                  >
                    Title
                  </Label>
                  <Input
                    id={`tracked-title-${idx}`}
                    value={row.title}
                    onChange={(e) => updateRow(idx, { title: e.target.value })}
                    placeholder="Chapter title"
                  />
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor={`tracked-start-${idx}`}
                    className="text-[11px] uppercase tracking-wide text-muted-foreground"
                  >
                    Start
                  </Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id={`tracked-start-${idx}`}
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
                    htmlFor={`tracked-end-${idx}`}
                    className="text-[11px] uppercase tracking-wide text-muted-foreground"
                  >
                    End
                  </Label>
                  <div className="flex items-center gap-1">
                    <Input
                      id={`tracked-end-${idx}`}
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
        <p className="pt-1 text-xs text-muted-foreground">
          Sorted by start time on save. Invalid times are ignored by the player.
        </p>
      </CardContent>
    </Card>
  );
}

export { serialize as serializeTimelineChapters };
