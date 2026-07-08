import type { z } from "@lms/types";
import type { RequestHandler } from "express";
import { ValidationError } from "../lib/errors.js";

type Source = "body" | "query" | "params";

export function validate<T extends z.ZodTypeAny>(
  schema: T,
  source: Source = "body",
): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const message = result.error.issues.map((i) => i.message).join(", ");
      return next(new ValidationError(message));
    }
    // Overwrite the validated source with the parsed/coerced data.
    // Use Object.defineProperty to avoid TS readonly complaints on req.query.
    if (source === "body") {
      req.body = result.data as z.infer<T>;
    } else if (source === "params") {
      Object.assign(req.params, result.data as z.infer<T>);
    } else {
      Object.defineProperty(req, "query", {
        value: result.data as z.infer<T>,
        writable: true,
        configurable: true,
      });
    }
    next();
  };
}
