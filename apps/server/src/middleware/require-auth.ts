import type { IncomingHttpHeaders } from "node:http";
import type { RequestHandler } from "express";
import { auth } from "../lib/auth.js";
import { UnauthorizedError } from "../lib/errors.js";

function toWebHeaders(nodeHeaders: IncomingHttpHeaders): Headers {
  const web = new Headers();
  for (const [key, value] of Object.entries(nodeHeaders)) {
    if (!value) continue;
    if (Array.isArray(value)) {
      for (const v of value) web.append(key, v);
    } else {
      web.append(key, value);
    }
  }
  return web;
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const session = await auth.api.getSession({
    headers: toWebHeaders(req.headers),
  });

  if (!session) {
    return next(new UnauthorizedError("Authentication required"));
  }

  req.user = session.user as Express.Request["user"];
  req.userId = session.user.id;
  next();
};
