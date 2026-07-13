import * as fs from "node:fs/promises";
import path from "node:path";

/**
 * Tiny append-only text logger used to capture breadcrumbs from the
 * video-processing pipeline while debugging. The pino logger in
 * ``lib/logger.ts`` writes JSON to stdout, which is fine for
 * production but hard to skim during interactive debugging — these
 * plain-text files in ``tmp/debug/`` give one file per area so you
 * can ``tail -f`` the one you care about.
 *
 * All writes are best-effort and swallow errors: debug logging must
 * never crash the worker. The directory is created on first use; the
 * whole ``tmp/`` tree is gitignored.
 *
 * Areas:
 *   - ``worker``  — BullMQ handler entry/exit and DB upsert breadcrumbs
 *   - ``cfqueue`` — Modal → Cloudflare Queue → server consumer events
 *   - ``status``  — ``GET /processing`` poll results
 *   - ``client``  — admin-web polling breadcrumbs (POSTed by the client)
 */
export type DebugArea = "worker" | "cfqueue" | "status" | "client";

const DEBUG_DIR = path.resolve(process.cwd(), "..", "..", "tmp", "debug");

let dirEnsured = false;
async function ensureDir(): Promise<void> {
  if (dirEnsured) return;
  await fs.mkdir(DEBUG_DIR, { recursive: true });
  dirEnsured = true;
}

const TS = (): string => new Date().toISOString();

export async function debugLog(
  area: DebugArea,
  message: string,
): Promise<void> {
  try {
    await ensureDir();
    const filePath = path.join(DEBUG_DIR, `${area}.log`);
    await fs.appendFile(filePath, `[${TS()}] ${message}\n`, "utf8");
  } catch {
    // never let debug logging break the app
  }
}

export async function clearDebugLog(area: DebugArea): Promise<void> {
  try {
    await ensureDir();
    const filePath = path.join(DEBUG_DIR, `${area}.log`);
    await fs.unlink(filePath);
  } catch {
    // file may not exist; that's fine
  }
}

export async function clearAllDebugLogs(): Promise<void> {
  await Promise.all(
    (["worker", "cfqueue", "status", "client"] as DebugArea[]).map(
      clearDebugLog,
    ),
  );
}
