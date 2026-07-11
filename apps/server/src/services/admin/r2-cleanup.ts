import { deleteObjectsFromBoth, keyFromUrl } from "@lms/object";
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
    thumbnail?: string | null;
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
    pushKey(keys, content.video.thumbnail);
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
