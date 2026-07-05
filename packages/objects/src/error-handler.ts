import { S3ServiceException } from "@aws-sdk/client-s3";
import type { NormalizedError } from "@lms/types/errors";

export function handleS3Error(err: unknown): NormalizedError | null {
  if (err instanceof S3ServiceException) {
    const httpStatus = err.$metadata?.httpStatusCode ?? 500;

    switch (err.name) {
      case "NoSuchKey":
      case "NotFound":
        return { statusCode: 404, message: "File not found in object storage" };
      case "NoSuchBucket":
        return { statusCode: 500, message: "Storage bucket misconfigured" };
      case "AccessDenied":
        return { statusCode: 403, message: "Access denied to object storage" };
      default:
        return {
          statusCode: httpStatus >= 400 ? httpStatus : 500,
          message: err.message || "Object storage error",
        };
    }
  }
  return null;
}
