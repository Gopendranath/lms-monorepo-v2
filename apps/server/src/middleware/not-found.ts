import type { RequestHandler } from "express";
import { NotFoundError } from "../lib/errors.js";

export const notFound: RequestHandler = (_req, _res) => {
  throw new NotFoundError(`Route ${_req.method} ${_req.path} not found`);
};
