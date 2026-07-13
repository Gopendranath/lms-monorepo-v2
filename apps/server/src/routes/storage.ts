import { Router, type IRouter } from "express";
import { ensureCdnObject } from "@lms/object";
import { NotFoundError } from "../lib/errors.js";
import { asyncHandler } from "../lib/async-handler.js";

const router: IRouter = Router();

/**
 * Lazy CDN fill for any stored R2 object. The player (or admin download)
 * hits this route with the object key as the path. The handler:
 *
 *   1. Calls ``ensureCdnObject(key)`` from @lms/objects which HEADs the
 *      CDN bucket and, on 404, copies the object from the private R2
 *      bucket into the CDN bucket.
 *   2. Returns a 302 to the public CDN URL so the client reads the file
 *      directly from the edge.
 *
 * If the object is missing from the private bucket too, the player gets
 * a 404 with a clear message — no infinite redirect loop, no broken
 * R2 master playlist references in the database.
 */
router.get(
  "/*splat",
  asyncHandler(async (req, res) => {
    const key = decodeURIComponent(
      (req.params as { splat?: string })["splat"] ?? "",
    ).replace(/^\/+/, "");
    if (!key) throw new NotFoundError("Missing object key");

    let publicUrl: string;
    try {
      const result = await ensureCdnObject(key);
      publicUrl = result.publicUrl;
    } catch (err) {
      // ``ensureCdnObject`` re-throws when the private bucket also 404s.
      // Surface as a player-friendly 404 so the master playlist references
      // a clean "object not found" instead of an opaque 500.
      const message = err instanceof Error ? err.message : String(err);
      if (/not found/i.test(message) || /NoSuchKey/i.test(message)) {
        throw new NotFoundError(`Object not found: ${key}`);
      }
      throw err;
    }

    res.setHeader("Cache-Control", "public, max-age=60");
    res.redirect(302, publicUrl);
  }),
);

export default router;
