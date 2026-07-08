import type { ErrorRequestHandler } from "express";
import { AppError } from "../lib/errors.js";
import { env } from "../config/env.js";
import { logger } from "../lib/logger.js";
import { handleZodError } from "@lms/types/error-handler";
import { handleRedisError } from "@lms/redis/error-handler";
import { handlePrismaError } from "@lms/db/error-handler";
import { handleS3Error } from "@lms/object/error-handler";
import { handleStripeError } from "@lms/stripe/error-handler";

const packageHandlers = [
  handleZodError,
  handleRedisError,
  handlePrismaError,
  handleS3Error,
  handleStripeError,
] as const;

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  logger.error({ err }, err.message ?? "Unknown error");

  for (const handler of packageHandlers) {
    const result = handler(err);
    if (result) {
      const isDev = env.NODE_ENV === "development";
      res.status(result.statusCode).json({
        success: false,
        error: {
          message: result.message,
          ...(result.details ? { details: result.details } : {}),
          ...(isDev ? { stack: (err as Error).stack } : {}),
        },
      });
      return;
    }
  }

  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message =
    err instanceof AppError ? err.message : "Internal server error";
  const isDev = env.NODE_ENV === "development";

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      ...(isDev ? { stack: (err as Error).stack } : {}),
    },
  });
};
