import { z } from "zod";
import type { NormalizedError } from "./errors.js";

export function handleZodError(err: unknown): NormalizedError | null {
  if (err instanceof z.ZodError) {
    return {
      statusCode: 400,
      message: "Validation failed",
      details: err.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
        code: i.code,
      })),
    };
  }
  return null;
}
