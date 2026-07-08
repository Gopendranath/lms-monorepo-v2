import type { RequestHandler } from "express";
import { ForbiddenError, UnauthorizedError } from "../lib/errors.js";

/**
 * Hard role check for superadmin-only operations (e.g. permission management).
 * This bypasses the DB permission table because permission management is a
 * meta operation that must not be reachable via the editable role permissions.
 */
export const requireSuperadmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    return next(new UnauthorizedError("Authentication required"));
  }
  if (req.user.role !== "superadmin") {
    return next(new ForbiddenError("Superadmin access required"));
  }
  next();
};
