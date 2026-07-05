import type { NormalizedError } from "@lms/types/errors";

export function handleRedisError(err: unknown): NormalizedError | null {
  if (!(err instanceof Error)) return null;

  const message = err.message ?? "";
  const code = (err as unknown as { code?: string }).code;

  const isRedisError =
    code === "ECONNREFUSED" ||
    code === "ETIMEDOUT" ||
    code === "ENOTFOUND" ||
    code === "CONNECTION_CLOSED" ||
    message.includes("Redis") ||
    message.includes("ioredis") ||
    message.includes("connect ECONNREFUSED") ||
    message.includes("connect ETIMEDOUT");

  if (isRedisError) {
    return {
      statusCode: 503,
      message: "Redis service unavailable",
    };
  }

  return null;
}
