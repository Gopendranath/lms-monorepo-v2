import "@vidstack/react/player/styles/base.css";
import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";

import {
  MediaPlayer,
  MediaProvider,
  Poster,
  Track,
  useMediaState,
} from "@vidstack/react";
import {
  DefaultVideoLayout,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";
import { useEffect } from "react";
import { Film } from "lucide-react";
import { LocalHLSProviderLoader } from "./local-hls-loader";

export interface VideoSubtitleTrack {
  language: string;
  url: string;
}

export interface VideoChapterTrack {
  title: string;
  start: string; // "HH:MM:SS"
  end: string;
}

export interface VideoPlayerProps {
  src: string; // HLS playlist (m3u8) URL
  title: string;
  poster?: string | null;
  /**
   * URL of the sprite image used for hover-preview thumbnails on the
   * scrub bar. The image is loaded by Vidstack automatically from the
   * same directory as ``spriteVtt`` (the WebVTT cue file references
   * ``#xywh`` regions of this sprite, and Vidstack resolves the
   * sibling image by URL convention).
   */
  sprite?: string | null;
  /**
   * URL of the WebVTT cue file for hover-preview thumbnails. Each
   * cue's text is ``#x,y,w,h`` (a region of the sprite). Required
   * for the scrub-bar preview to render.
   */
  spriteVtt?: string | null;
  subtitles?: VideoSubtitleTrack[];
  chapters?: VideoChapterTrack[];
  onTimeUpdate?: (currentTimeMs: number, durationMs: number) => void;
}

const HHMMSS_RE = /^(\d{2}):(\d{2}):(\d{2})$/;

function hhmssToSeconds(value: string): number {
  const match = HHMMSS_RE.exec(value);
  if (!match) return 0;
  const [, h, m, s] = match;
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
}

function languageLabel(language: string): string {
  const trimmed = language.trim();
  if (trimmed.length === 0) return "Track";
  // BCP-47 → "en-US" → "English (United States)" best-effort, else echo.
  try {
    const locale = new Intl.DisplayNames(
      [typeof navigator !== "undefined" ? navigator.language : "en"],
      { type: "language" },
    );
    const base = trimmed.split("-")[0]?.toLowerCase() ?? trimmed;
    const name = locale.of(base);
    if (name && name !== base) {
      return name.charAt(0).toUpperCase() + name.slice(1);
    }
  } catch {
    // Intl.DisplayNames may not support every locale code; fall through.
  }
  return trimmed.toUpperCase();
}

function buildChaptersVtt(chapters: VideoChapterTrack[]): string | null {
  if (chapters.length === 0) return null;
  const cues = chapters.map((c, idx) => {
    const start = hhmssToSeconds(c.start);
    const end = hhmssToSeconds(c.end);
    const fmt = (s: number) => {
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      const ss = Math.floor(s % 60);
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${pad(h)}:${pad(m)}:${pad(ss)}.000`;
    };
    return `${idx + 1}\n${fmt(start)} --> ${fmt(end)}\n${c.title}`;
  });
  return `WEBVTT\n\n${cues.join("\n\n")}\n`;
}

function subtitleType(url: string): "vtt" | "srt" {
  if (url.toLowerCase().endsWith(".srt")) return "srt";
  return "vtt";
}

function VideoPlayerTimeReporter({
  onTimeUpdate,
}: {
  onTimeUpdate?: (currentTimeMs: number, durationMs: number) => void;
}) {
  // Subscribes to player state without re-rendering the whole tree.
  // `useMediaState` returns a fresh value on every state change.
  const currentTime = useMediaState("currentTime");
  const duration = useMediaState("duration");
  useEffect(() => {
    if (!onTimeUpdate) return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    onTimeUpdate(currentTime * 1000, duration * 1000);
  }, [currentTime, duration, onTimeUpdate]);
  return null;
}

export function VideoPlayer({
  src,
  title,
  poster,
  spriteVtt,
  subtitles = [],
  chapters = [],
  onTimeUpdate,
}: VideoPlayerProps) {
  // Build an in-memory chapter track from the timelines. We use a Blob URL
  // so Vidstack loads it like a regular track — keeps the component
  // stateless and avoids writing VTT files to R2.
  const chapterVtt = buildChaptersVtt(chapters);
  const chapterUrl =
    chapterVtt != null
      ? URL.createObjectURL(new Blob([chapterVtt], { type: "text/vtt" }))
      : null;
  useEffect(() => {
    return () => {
      if (chapterUrl) URL.revokeObjectURL(chapterUrl);
    };
  }, [chapterUrl]);

  if (!src) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed bg-muted/40 text-sm text-muted-foreground">
        <div className="flex flex-col items-center gap-2 text-center">
          <Film className="size-8 opacity-60" />
          <p>This video has no playable source.</p>
        </div>
      </div>
    );
  }

  return (
    <MediaPlayer
      title={title}
      src={src}
      crossOrigin
      playsInline
      className="w-full overflow-hidden rounded-lg border bg-black"
      style={{ aspectRatio: "16 / 9" }}
    >
      <MediaProvider loaders={[LocalHLSProviderLoader]}>
        {poster ? (
          <Poster className="vds-poster" src={poster} alt={title} />
        ) : null}
        {subtitles.map((s) => (
          <Track
            key={s.language}
            src={s.url}
            kind="subtitles"
            label={languageLabel(s.language)}
            language={s.language.split("-")[0]?.toLowerCase() ?? s.language}
            type={subtitleType(s.url)}
          />
        ))}
        {chapterUrl ? (
          <Track
            default
            src={chapterUrl}
            kind="chapters"
            label="Chapters"
            language="en"
          />
        ) : null}
        <DefaultVideoLayout
          icons={defaultLayoutIcons}
          thumbnails={spriteVtt ?? undefined}
          // ``DefaultLayoutProps.noGestures`` disables Vidstack's
          // "press to play/pause" gesture on the player canvas. The
          // play/pause button lives inside the player root, so a click
          // on the button bubbles to the player and the gesture fires
          // ``togglePlay`` a second time — visible to the user as
          // "click play, starts, instantly stops" and "click pause,
          // pauses, immediately resumes". Turning the gesture off
          // leaves the bottom-controls play/pause button as the only
          // source of state changes.
          noGestures
        />
        {onTimeUpdate ? (
          <VideoPlayerTimeReporter onTimeUpdate={onTimeUpdate} />
        ) : null}
      </MediaProvider>
    </MediaPlayer>
  );
}
