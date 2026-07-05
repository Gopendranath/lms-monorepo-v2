import type { z } from "@lms/types";
import type { RequestHandler } from "express";
import { ValidationError } from "../lib/errors.js";

export function validate<T extends z.ZodTypeAny>(schema: T): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const message = result.error.issues.map((i) => i.message).join(", ");
      return next(new ValidationError(message));
    }
    req.body = result.data as z.infer<T>;
    next();
  };
}
