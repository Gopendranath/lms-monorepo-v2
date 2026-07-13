import { env } from "../config/env.js";

/**
 * Build the server-side storage URL for an R2 object key. Stored media
 * URLs in the DB always point at this route so reads flow through the
 * CDN lazy-fill handler in ``routes/storage.ts``.
 *
 * Example: mediaUrlFor("videos/playlist/abc/master.m3u8")
 *   → "http://localhost:3003/api/v1/storage/videos/playlist/abc/master.m3u8"
 */
export function mediaUrlFor(key: string | null | undefined): string | null {
  if (!key) return null;
  const base = env.STORAGE_BASE_URL;
  return `${base}/${key.replace(/^\/+/, "")}`;
}
