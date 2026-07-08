import "dotenv/config";
import { Redis } from "ioredis";

export const redis = new Redis(process.env["REDIS_URL"]!, {
  lazyConnect: true,
  maxRetriesPerRequest: 0,
});

redis.on("error", () => {
  // Suppress unhandled error events; errors are surfaced via connect() at
  // startup and via the centralized error-handler middleware at runtime.
});

export async function connect(logger?: {
  info(msg: string): void;
  error(msg: string): void;
}) {
  const log = logger ?? console;
  try {
    const pong = await redis.ping();
    log.info(`Redis connected successfully (${pong})`);
  } catch (err) {
    const msg =
      (err as Error).message ||
      String((err as unknown as Record<string, unknown>).code ?? "") ||
      "connection refused";
    log.error(`Failed to connect to Redis (${msg})`);
    throw err;
  }
}
