import "dotenv/config";
import { z } from "@lms/types";

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  STRIPE_SECRET_KEY: z.string().min(1),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  /**
   * Public origin of the lms-web app. Used to build the absolute
   * `success_url` / `cancel_url` for Stripe Checkout redirects.
   * Falls back to the first CORS origin in dev.
   */
  LMS_WEB_URL: z
    .string()
    .url()
    .optional()
    .transform((v) => v?.replace(/\/+$/, "")),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.string().url(),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),
  CORS_ORIGIN: z
    .string()
    .default("http://localhost:3000")
    .transform((v) =>
      v
        .split(",")
        .map((s) => s.trim().replace(/\/+$/, ""))
        .filter(Boolean),
    ),
  MODAL_URL: z
    .string()
    .url()
    .optional()
    .transform((v) => v?.replace(/\/+$/, "")),
  MODAL_API_KEY: z.string().min(1).optional(),
  MODAL_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(60 * 60 * 1000),
  MODAL_DISABLED: z
    .string()
    .optional()
    .transform((v) => v === "1" || v === "true"),
  /**
   * Cloudflare account id (the 32-char hex). Required to pull progress
   * events from the Modal→Cloudflare→Server video pipeline. The
   * ``cloudflare-queue-consumer`` worker is a no-op when any of the
   * three CLOUDFLARE_* vars is missing.
   */
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  /** Cloudflare queue id for the ``video-progress`` queue. */
  CLOUDFLARE_QUEUE_ID: z.string().optional(),
  /**
   * Cloudflare API token with ``Account: Queues: Edit`` scope. Used as
   * ``Authorization: Bearer {token}`` on the Queues HTTP API.
   */
  CLOUDFLARE_API_TOKEN: z.string().optional(),
  /**
   * Public base URL of the storage proxy route. Stored media URLs in the DB
   * point at this prefix so every read goes through ``GET /api/v1/storage/*``
   * which performs the CDN lazy-fill (``ensureCdnObject``) and 302-redirects
   * to the CDN URL. Set to the public origin that fronts the API in
   * production (e.g. ``https://api.lms.com/api/v1/storage``). In local dev
   * use the admin-web origin so requests flow through the Next.js proxy
   * (e.g. ``http://localhost:3003/api/v1/storage``).
   */
  STORAGE_BASE_URL: z
    .string()
    .min(1)
    .default("http://localhost:3003/api/v1/storage")
    .transform((v) => v.replace(/\/+$/, "")),
});

export const env = envSchema.parse(process.env);
