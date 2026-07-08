import type { RequestHandler } from "express";
import { UnauthorizedError } from "../lib/errors.js";
import type { UserRole } from "@lms/types";

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError("Authentication required"));
    }

    if (!req.user.role || !allowedRoles.includes(req.user.role)) {
      return next(
        new UnauthorizedError(`Requires one of: ${allowedRoles.join(", ")}`),
      );
    }

    next();
  };
}
