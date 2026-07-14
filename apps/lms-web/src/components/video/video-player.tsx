import "@vidstack/react/player/styles/base.css";
import "@vidstack/react/player/styles/default/theme.css";
import "@vidstack/react/player/styles/default/layouts/video.css";

import {
  MediaPlayer,
  MediaProvider,
  Poster,
  Track,
  useMediaRemote,
  useMediaState,
} from "@vidstack/react";
import type { MutableRefObject } from "react";
import {
  DefaultVideoLayout,
  defaultLayoutIcons,
} from "@vidstack/react/player/layouts/default";
import { useEffect, useMemo, useRef } from "react";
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
  /**
   * Imperative seek channel. The parent assigns a positive number of
   * seconds; the player seeks to it on the next render and resets the
   * value back to ``null``. Lets siblings (timeline cuts bar) drive the
   * playhead without owning a ref to the player.
   */
  seekRequestRef?: MutableRefObject<number | null>;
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

function VideoPlayerSeekBridge({
  seekRequestRef,
}: {
  seekRequestRef?: MutableRefObject<number | null>;
}) {
  const remote = useMediaRemote();
  // The ref is the channel siblings (timeline cuts bar) use to
  // request a seek. We read it on every render and act if a request
  // is pending, then reset the ref to ``null``. Runs after every
  // render, but is a cheap ref read + no-op in the common case.
  // ``remote.seek`` is idempotent and the ref is cleared after
  // seeking, so repeated runs don't compound.
  useEffect(() => {
    if (!seekRequestRef) return;
    const target = seekRequestRef.current;
    if (target == null || !Number.isFinite(target)) return;
    remote.seek(Math.max(0, target));
    seekRequestRef.current = null;
  });
  return null;
}

/**
 * Transparent overlay that turns clicks on the video canvas into a
 * play/pause toggle. Sits at ``z-index: 1`` — above the media outlet
 * (z-index 0) and below the Vidstack controls (z-index 10) — so clicks
 * on the play button, progress bar, volume, fullscreen, etc. land on
 * the controls and never reach this overlay.
 */
function VideoClickToPlay() {
  const remote = useMediaRemote();
  const paused = useMediaState("paused");
  return (
    <div
      aria-hidden
      className="absolute inset-0 z-[1] cursor-pointer"
      onClick={() => {
        if (paused) remote.play();
        else remote.pause();
      }}
    />
  );
}

export function VideoPlayer({
  src,
  title,
  poster,
  spriteVtt,
  subtitles = [],
  chapters = [],
  onTimeUpdate,
  seekRequestRef,
}: VideoPlayerProps) {
  // Build an in-memory chapter track from the timelines. We use a Blob URL
  // so Vidstack loads it like a regular track — keeps the component
  // stateless and avoids writing VTT files to R2. The blob URL is
  // keyed by the joined timeline signatures so it stays stable across
  // parent re-renders that don't actually change the chapter set
  // (otherwise Vidstack reloads the chapter track mid-play and the
  // markers disappear until the next user interaction).
  const chapterKey = chapters
    .map((c) => `${c.title}|${c.start}|${c.end}`)
    .join("\n");
  const chapterUrl = useMemo(() => {
    const vtt = buildChaptersVtt(chapters);
    if (vtt == null) return null;
    return URL.createObjectURL(new Blob([vtt], { type: "text/vtt" }));
    // chapterKey above is the stable identity for `chapters`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapterKey]);
  useEffect(() => {
    return () => {
      if (chapterUrl) URL.revokeObjectURL(chapterUrl);
    };
  }, [chapterUrl]);

  // ``onTimeUpdate`` is passed straight to ``MediaPlayer``. Vidstack
  // fires this on every playback tick (HTML5 ``timeupdate`` event,
  // debounced internally). The parent must memoize the callback with
  // ``useCallback`` so the prop reference is stable — otherwise Vidstack
  // would re-attach the listener on every render.
  //
  // Why we don't use ``useMediaState("currentTime")`` + a ``useEffect``
  // bridge: ``useMediaState`` subscribes to the player's full state
  // store and re-renders on EVERY state change (paused, volume,
  // viewType, …), not just ``currentTime``. The bridge effect then
  // fires, calls ``setState`` in the parent, parent re-renders, and
  // the store fires again for the next state change — "Maximum update
  // depth" within a few frames of playback. The event prop bypasses
  // the store subscription entirely.
  //
  // The duration check guards against the first few ticks that fire
  // before the media has loaded metadata (``currentTime`` is 0 and
  // ``duration`` is ``NaN``); we just skip those. We listen to multiple
  // lifecycle events because HLS playlists report duration at
  // different points: ``loadedmetadata`` fires when the manifest is
  // parsed (duration may still be ``NaN`` or ``Infinity`` for live);
  // ``loadeddata`` fires when the first frame is decoded; ``canplay``
  // fires when there's enough buffered media to start playback; and
  // ``durationchange`` fires every time the duration updates (HLS
  // re-emits it after each segment as the player learns the real
  // total). Whichever event reports a usable duration first wins.
  const durationRef = useRef(0);
  const writeDurationFromTarget = (
    target: EventTarget | null | undefined,
  ): void => {
    const el = target as HTMLMediaElement | null;
    const next = el?.duration;
    if (Number.isFinite(next) && (next ?? 0) > 0) {
      durationRef.current = next as number;
    }
  };
  const handleLoadedMetadata = onTimeUpdate
    ? (nativeEvent: { currentTarget: EventTarget | null }) =>
        writeDurationFromTarget(nativeEvent.currentTarget)
    : undefined;
  const handleLoadedData = onTimeUpdate
    ? (nativeEvent: { currentTarget: EventTarget | null }) =>
        writeDurationFromTarget(nativeEvent.currentTarget)
    : undefined;
  // ``onCanPlay`` in Vidstack receives ``(detail, nativeEvent)``. The
  // second argument has the underlying ``HTMLMediaElement`` on
  // ``currentTarget`` — read duration from there.
  const handleCanPlay = onTimeUpdate
    ? (_detail: unknown, nativeEvent: { currentTarget: EventTarget | null }) =>
        writeDurationFromTarget(nativeEvent.currentTarget)
    : undefined;
  // ``onDurationChange`` in Vidstack receives ``(detail: number,
  // nativeEvent)`` where ``detail`` is the new duration. Trust the
  // detail directly; the underlying media element's ``duration`` may
  // still be a stale or ``Infinity`` value when the event fires.
  const handleDurationChange = onTimeUpdate
    ? (detail: number) => {
        if (Number.isFinite(detail) && detail > 0) {
          durationRef.current = detail;
        }
      }
    : undefined;
  const handleTimeUpdate = onTimeUpdate
    ? (detail: { currentTime: number }) => {
        // Best-effort: if the lifecycle events above haven't reported a
        // duration yet (HLS manifest only, no segments), the parent
        // still gets a useful ``currentTime`` even without a known
        // duration. We forward both as ms, with ``0`` duration if
        // unknown — the consumer (tracker bar) treats unknown
        // duration as "no clamp" rather than blocking the UI.
        const duration = durationRef.current;
        onTimeUpdate(detail.currentTime * 1000, (duration || 0) * 1000);
      }
    : undefined;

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
      onLoadedMetadata={handleLoadedMetadata}
      onLoadedData={handleLoadedData}
      onCanPlay={handleCanPlay}
      onDurationChange={handleDurationChange}
      onTimeUpdate={handleTimeUpdate}
      // Vidstack's fullscreen flow calls ``screen.orientation.lock``
      // wrapped in a logging proxy. On desktop Chromium the lock
      // throws ``DOMException: Operation is not supported`` and the
      // proxy then crashes with ``this.$state[prop] is not a
      // function`` while trying to log it. Vidstack's fullscreen
      // handler short-circuits the lock when
      // ``fullscreenOrientation === "none"`` (``isUndefined(lockType)
      // || lockType === "none" || !orientation.supported``).
      // ``{undefined}`` is dropped by React and falls back to the
      // default ``"landscape"``, which still triggers the lock — so
      // we pass the explicit ``"none"`` sentinel.
      fullscreenOrientation="none"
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
          // built-in ``pointerdown`` → ``toggle:play`` gesture on the
          // media outlet. The default gesture's ``_inBounds`` check
          // covers the whole player rect, so it fires for clicks on
          // any control (fullscreen, volume, captions, …) and races
          // with the fullscreen state change, producing
          // ``this.$state[prop] is not a function`` in the listener
          // and double-toggling playback. We render our own
          // ``VideoClickToPlay`` overlay below the controls instead —
          // it sits at ``z-index: 1`` so the controls (z-index: 10)
          // always win for control-area clicks.
          noGestures
        />
        <VideoClickToPlay />
        {seekRequestRef ? (
          <VideoPlayerSeekBridge seekRequestRef={seekRequestRef} />
        ) : null}
      </MediaProvider>
    </MediaPlayer>
  );
}
