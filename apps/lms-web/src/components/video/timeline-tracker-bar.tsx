"use client";

import { useState } from "react";
import { Circle, Square, X } from "lucide-react";
import { Button } from "@lms/ui/components/button";
import { Card, CardContent } from "@lms/ui/components/card";
import { Input } from "@lms/ui/components/input";
import { Label } from "@lms/ui/components/label";
import {
  secondsToHhmmss,
  type TimelineChapter,
} from "./timeline-chapter-editor";

type TrackerPhase = "idle" | "recording" | "naming";

export function TimelineTrackerBar({
  currentTimeMs,
  durationMs,
  canEdit,
  onAdd,
}: {
  currentTimeMs: number;
  durationMs: number;
  canEdit: boolean;
  onAdd: (chapter: TimelineChapter) => void;
}) {
  const [phase, setPhase] = useState<TrackerPhase>("idle");
  const [recordStartMs, setRecordStartMs] = useState<number | null>(null);
  const [recordEndMs, setRecordEndMs] = useState<number | null>(null);
  const [draftTitle, setDraftTitle] = useState("");

  // The record button is gated on the user's edit permission, not on
  // the player's known duration. Duration is only used to clamp the
  // playhead; if it's still unknown (HLS manifest not fully parsed
  // yet) we accept the raw ``currentTime`` value, which is always
  // >= 0.
  const ready = canEdit;

  const clampPlayhead = (ms: number): number => {
    if (durationMs <= 0) return Math.max(0, ms);
    return Math.max(0, Math.min(ms, durationMs));
  };

  const startTracking = () => {
    if (!ready) return;
    setRecordStartMs(clampPlayhead(currentTimeMs));
    setRecordEndMs(null);
    setDraftTitle("");
    setPhase("recording");
  };

  const stopTracking = () => {
    if (recordStartMs == null) return;
    setRecordEndMs(clampPlayhead(currentTimeMs));
    setDraftTitle("");
    setPhase("naming");
  };

  const discard = () => {
    setPhase("idle");
    setRecordStartMs(null);
    setRecordEndMs(null);
    setDraftTitle("");
  };

  const confirm = () => {
    if (recordStartMs == null || recordEndMs == null) return;
    const startMs = Math.min(recordStartMs, recordEndMs);
    const endMs = Math.max(recordStartMs, recordEndMs);
    if (endMs - startMs <= 0) {
      discard();
      return;
    }
    const trimmed = draftTitle.trim();
    const title =
      trimmed.length > 0
        ? trimmed
        : `Chapter ${secondsToHhmmss(startMs / 1000)}`;
    onAdd({
      title,
      start: secondsToHhmmss(startMs / 1000),
      end: secondsToHhmmss(endMs / 1000),
    });
    discard();
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      confirm();
    } else if (e.key === "Escape") {
      e.preventDefault();
      discard();
    }
  };

  const rangeStart =
    recordStartMs != null && recordEndMs != null
      ? Math.min(recordStartMs, recordEndMs)
      : null;
  const rangeEnd =
    recordStartMs != null && recordEndMs != null
      ? Math.max(recordStartMs, recordEndMs)
      : null;

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-3 pt-4">
        {phase === "idle" ? (
          <>
            <Button
              type="button"
              size="sm"
              onClick={startTracking}
              disabled={!ready}
              title={
                canEdit
                  ? "Start tracking a new chapter"
                  : "You don't have permission to record timestamps"
              }
            >
              <Circle className="mr-2 size-3 fill-red-500 text-red-500" />
              Start tracking
            </Button>
            <p className="text-xs text-muted-foreground">
              Press play, hit start, scrub to the end, then stop and name the
              chapter.
            </p>
          </>
        ) : null}

        {phase === "recording" ? (
          <>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={stopTracking}
            >
              <Square className="mr-2 size-3 fill-current" />
              Stop tracking
            </Button>
            <span className="font-mono text-xs text-muted-foreground">
              {recordStartMs != null
                ? `From ${secondsToHhmmss(recordStartMs / 1000)} → ${secondsToHhmmss(currentTimeMs / 1000)}`
                : null}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={discard}
              aria-label="Discard tracking"
            >
              <X className="mr-1 size-3" />
              Cancel
            </Button>
          </>
        ) : null}

        {phase === "naming" && rangeStart != null && rangeEnd != null ? (
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <Label
              htmlFor="tracker-chapter-name"
              className="text-[11px] uppercase tracking-wide text-muted-foreground"
            >
              Name
            </Label>
            <Input
              id="tracker-chapter-name"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={handleNameKeyDown}
              placeholder="Chapter title"
              className="max-w-xs"
              autoFocus
            />
            <span className="font-mono text-xs text-muted-foreground">
              {secondsToHhmmss(rangeStart / 1000)} –{" "}
              {secondsToHhmmss(rangeEnd / 1000)} (
              {secondsToHhmmss((rangeEnd - rangeStart) / 1000)})
            </span>
            <Button type="button" size="sm" onClick={confirm}>
              Save chapter
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={discard}>
              Discard
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
