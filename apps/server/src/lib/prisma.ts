import { NotFoundError } from "./errors.js";

const PRISMA_NOT_FOUND = "P2025";

function isPrismaNotFound(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === PRISMA_NOT_FOUND
  );
}

/**
 * Throws `NotFoundError` if the given error is a Prisma "record not found"
 * (code P2025). Re-throws everything else so the centralized error handler
 * can normalize it.
 */
export function rethrowIfNotFound(err: unknown): never {
  if (isPrismaNotFound(err)) {
    throw new NotFoundError();
  }
  throw err;
}
