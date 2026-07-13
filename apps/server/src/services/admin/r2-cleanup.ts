import {
  deleteObjectsFromBoth,
  deletePrefixFromBoth,
  keyFromUrl,
} from "@lms/object";
import { logger } from "../../lib/logger.js";

interface UrlBearingItem {
  url?: string | null;
}

interface ContentUrlShape {
  textUrl?: string | null;
  quizUrl?: string | null;
  markdownUrl?: string | null;
  video?: {
    source?: string | null;
    playlist?: string | null;
    thumbnail?: string | null;
    sprite?: string | null;
    spriteVtt?: string | null;
    materials?: UrlBearingItem[];
    subtitles?: UrlBearingItem[];
    transcriptions?: UrlBearingItem[];
  } | null;
  capstone?: {
    configUrl?: string | null;
    attachments?: UrlBearingItem[];
  } | null;
  supplements?: UrlBearingItem[];
  others?: UrlBearingItem[];
}

function pushKey(out: string[], url: string | null | undefined) {
  const key = keyFromUrl(url ?? "");
  if (key) out.push(key);
}

/**
 * Walk a Content record (and its type-specific relations) and return
 * every R2 object key it references. Order is stable; duplicates are
 * preserved so `deleteObjects` can de-duplicate on its own.
 */
export function collectContentKeys(content: ContentUrlShape): string[] {
  const keys: string[] = [];
  pushKey(keys, content.textUrl);
  pushKey(keys, content.quizUrl);
  pushKey(keys, content.markdownUrl);
  if (content.video) {
    pushKey(keys, content.video.source);
    pushKey(keys, content.video.playlist);
    pushKey(keys, content.video.thumbnail);
    pushKey(keys, content.video.sprite);
    pushKey(keys, content.video.spriteVtt);
    for (const m of content.video.materials ?? []) pushKey(keys, m.url);
    for (const s of content.video.subtitles ?? []) pushKey(keys, s.url);
    for (const t of content.video.transcriptions ?? []) pushKey(keys, t.url);
  }
  if (content.capstone) {
    pushKey(keys, content.capstone.configUrl);
    for (const a of content.capstone.attachments ?? []) pushKey(keys, a.url);
  }
  for (const s of content.supplements ?? []) pushKey(keys, s.url);
  for (const o of content.others ?? []) pushKey(keys, o.url);
  return keys;
}

/**
 * Walk a Content record and return every R2 key *prefix* whose entire
 * subtree should be deleted on content removal. Used for content types
 * that write a directory tree of files where the DB only tracks a
 * single entry-point URL.
 *
 * Today this is just the HLS playlist tree:
 *
 *     videos/playlist/{contentId}/master.m3u8
 *     videos/playlist/{contentId}/resolutions/.../index.m3u8
 *     videos/playlist/{contentId}/resolutions/.../seg_NNNNN.ts
 *     videos/playlist/{contentId}/audio/index.m3u8
 *     videos/playlist/{contentId}/audio/seg_NNNNN.ts
 *
 * Only the master URL is stored on ``VideoContent.playlist``; the
 * variant playlists and segment files have no DB row, so they must be
 * enumerated by prefix. Returns an empty array when there is nothing
 * to enumerate.
 */
export function collectContentPrefixes(content: ContentUrlShape): string[] {
  const prefixes: string[] = [];
  if (content.video) {
    const playlistKey = keyFromUrl(content.video.playlist ?? "");
    if (playlistKey) {
      // playlistKey looks like ``videos/playlist/{id}/master.m3u8``;
      // strip the basename to get the directory prefix.
      const idx = playlistKey.lastIndexOf("/");
      if (idx > 0) {
        prefixes.push(playlistKey.slice(0, idx + 1));
      }
    }
  }
  return prefixes;
}

export interface R2PurgeReport {
  total: number;
  deleted: number;
  failed: number;
  failedKeys: string[];
}

/**
 * Best-effort R2 purge. Logs failures with context, never throws.
 * Call BEFORE the DB delete so the source-of-truth row removal is the
 * final committed step.
 */
export async function purgeR2Keys(
  keys: string[],
  label: string,
): Promise<R2PurgeReport> {
  if (keys.length === 0) {
    return { total: 0, deleted: 0, failed: 0, failedKeys: [] };
  }
  try {
    const { deleted, failed } = await deleteObjectsFromBoth(keys);
    if (failed.length > 0) {
      logger.warn(
        { label, failedCount: failed.length, failedKeys: failed },
        "[r2-cleanup] some objects could not be deleted",
      );
    }
    return {
      total: keys.length,
      deleted: deleted.length,
      failed: failed.length,
      failedKeys: failed,
    };
  } catch (err) {
    logger.error(
      { label, err, count: keys.length },
      "[r2-cleanup] batch delete threw",
    );
    return {
      total: keys.length,
      deleted: 0,
      failed: keys.length,
      failedKeys: keys,
    };
  }
}

/**
 * Best-effort R2 prefix purge. For each prefix, lists every key
 * underneath and deletes them (private + best-effort CDN). Used for
 * content types that write a directory tree (HLS). Never throws;
 * partial failures are reported via the ``R2PurgeReport``.
 */
export async function purgeR2Prefixes(
  prefixes: string[],
  label: string,
): Promise<R2PurgeReport> {
  if (prefixes.length === 0) {
    return { total: 0, deleted: 0, failed: 0, failedKeys: [] };
  }
  let total = 0;
  let deleted = 0;
  const failedKeys: string[] = [];
  for (const prefix of prefixes) {
    try {
      const result = await deletePrefixFromBoth(prefix);
      total += result.deleted.length + result.failed.length;
      deleted += result.deleted.length;
      failedKeys.push(...result.failed);
      if (result.failed.length > 0) {
        logger.warn(
          { label, prefix, failedCount: result.failed.length },
          "[r2-cleanup] some objects under prefix could not be deleted",
        );
      }
    } catch (err) {
      logger.error({ label, prefix, err }, "[r2-cleanup] prefix delete threw");
      failedKeys.push(prefix);
    }
  }
  return { total, deleted, failed: failedKeys.length, failedKeys };
}
