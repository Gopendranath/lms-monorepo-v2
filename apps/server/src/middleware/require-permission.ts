import type { RequestHandler } from "express";
import { ForbiddenError, UnauthorizedError } from "../lib/errors.js";
import { hasUserPermission } from "../lib/permissions-cache.js";

/**
 * Server-driven per-user permission check.
 * - Superadmin always passes.
 * - Otherwise checks the per-user UserPermission table (cached in memory).
 * Emits 401 if not authenticated, 403 if the user lacks the permission.
 */
export function requirePermission(
  resource: string,
  action: string,
): RequestHandler {
  return async (req, _res, next) => {
    try {
      if (!req.user) {
        return next(new UnauthorizedError("Authentication required"));
      }
      if (req.user.role === "superadmin") {
        return next();
      }
      if (!req.userId) {
        return next(new UnauthorizedError("Authentication required"));
      }
      const allowed = await hasUserPermission(req.userId, resource, action);
      if (!allowed) {
        return next(
          new ForbiddenError(`Missing permission: ${resource}:${action}`),
        );
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
