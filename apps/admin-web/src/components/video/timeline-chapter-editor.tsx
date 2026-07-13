"use client";

import { useMemo } from "react";
import { Play, Scissors } from "lucide-react";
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
    const currentSec = currentTimeMs / 1000;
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
          startSec: start,
          endSec: end,
          durationSec: Math.max(0, end - start),
          leftPct: left * 100,
          widthPct: (right - left) * 100,
          color: CUT_PALETTE[i % CUT_PALETTE.length],
          active: currentSec >= start && currentSec < end,
        };
      })
      .filter((s): s is NonNullable<typeof s> => s !== null);
  }, [chapters, durationSec, currentTimeMs]);

  const playheadPct =
    durationSec > 0
      ? Math.max(0, Math.min(100, (currentTimeMs / 1000 / durationSec) * 100))
      : 0;

  return (
    <div className="space-y-2">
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
            key={`seg-${s.index}-${s.title}`}
            onClick={() => onSeek(s.startSec)}
            title={`${s.title} — ${secondsToHhmmss(s.startSec)}`}
            className={cn(
              "absolute inset-y-0 cursor-pointer transition-opacity hover:opacity-100",
              s.color,
              s.active ? "opacity-100" : "opacity-90",
            )}
            style={{ left: `${s.leftPct}%`, width: `${s.widthPct}%` }}
            aria-label={`Seek to chapter ${s.title}`}
            aria-current={s.active ? "true" : undefined}
          />
        ))}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-foreground/80"
          style={{ left: `calc(${playheadPct}% - 1px)` }}
        />
      </div>
      {segments.length > 0 ? (
        <ul
          className="divide-y divide-border overflow-hidden rounded-md border bg-card"
          aria-label="Chapter list"
        >
          {segments.map((s) => (
            <li key={`row-${s.index}-${s.title}`}>
              <button
                type="button"
                onClick={() => onSeek(s.startSec)}
                aria-current={s.active ? "true" : undefined}
                aria-label={`Jump to ${s.title} at ${secondsToHhmmss(s.startSec)}`}
                className={cn(
                  "flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none",
                  s.active && "bg-muted",
                )}
              >
                <Play
                  className={cn(
                    "size-3 shrink-0",
                    s.active ? "text-foreground" : "text-muted-foreground",
                  )}
                  aria-hidden
                />
                <span
                  className={cn(
                    "inline-block size-2 shrink-0 rounded-sm",
                    s.color,
                  )}
                  aria-hidden
                />
                <span
                  className={cn(
                    "min-w-5 shrink-0 font-mono text-[10px] text-muted-foreground",
                  )}
                >
                  #{s.index + 1}
                </span>
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate",
                    s.active
                      ? "font-medium text-foreground"
                      : "text-foreground/90",
                  )}
                  title={s.title}
                >
                  {s.title}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                  {secondsToHhmmss(s.startSec)}
                </span>
                <span className="hidden shrink-0 font-mono text-[10px] text-muted-foreground sm:inline">
                  {"\u2192"} {secondsToHhmmss(s.endSec)}
                </span>
                <span className="w-14 shrink-0 text-right font-mono text-[10px] text-muted-foreground">
                  {secondsToHhmmss(s.durationSec)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
