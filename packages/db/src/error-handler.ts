import { Prisma } from "./generated/prisma/client.js";
import type { NormalizedError } from "@lms/types/errors";

export function handlePrismaError(err: unknown): NormalizedError | null {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P2002":
        return {
          statusCode: 409,
          message: "A record with this value already exists",
        };
      case "P2025":
        return { statusCode: 404, message: "Record not found" };
      case "P2003":
        return { statusCode: 400, message: "Referenced record does not exist" };
      case "P2014":
        return { statusCode: 400, message: "Required relation violation" };
      default:
        return { statusCode: 400, message: `Database error (${err.code})` };
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return { statusCode: 400, message: "Invalid database query" };
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    return { statusCode: 503, message: "Database connection failed" };
  }

  if (err instanceof Prisma.PrismaClientUnknownRequestError) {
    return { statusCode: 500, message: "Unknown database error" };
  }

  return null;
}
