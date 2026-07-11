import {
  abortMultipart,
  deleteObjectFromBoth,
  ensureCdnObject,
  keyFromUrl,
  presignMultipartCreate,
  presignMultipartComplete,
  presignMultipartParts,
  presignPut,
} from "@lms/object";
import type { PresignMultipartInput, PresignUploadInput } from "@lms/types";
import { logger } from "../../lib/logger.js";

const KIND_PREFIX: Record<PresignUploadInput["kind"], string> = {
  "video-source": "videos/source",
  "video-playlist": "videos/playlist",
  "video-thumbnail": "videos/thumbnails",
  "video-material": "videos/materials",
  subtitle: "videos/subtitles",
  transcription: "videos/transcriptions",
  "text-markdown": "text",
  "quiz-json": "quizzes",
  "capstone-config": "capstones",
  "content-markdown": "content-descriptions",
  attachment: "capstones/attachments",
  supplement: "supplements",
  other: "misc",
  "course-cover": "courses/covers",
  "course-thumbnail": "courses/thumbnails",
};

export async function presignSingle(input: PresignUploadInput) {
  const prefix = KIND_PREFIX[input.kind];
  return presignPut(prefix, input.filename, input.contentType);
}

export async function presignMultipartStart(
  input: PresignMultipartInput,
  partSize: number,
  totalParts: number,
) {
  const prefix = KIND_PREFIX[input.kind];
  const { key, uploadId, publicUrl } = await presignMultipartCreate(
    prefix,
    input.filename,
    input.contentType,
  );
  const partNumbers = Array.from({ length: totalParts }, (_, i) => i + 1);
  const parts = await presignMultipartParts(key, uploadId, partNumbers);
  return {
    key,
    uploadId,
    publicUrl,
    partSize,
    totalParts,
    parts,
  };
}

export async function presignMultipartExtraParts(
  key: string,
  uploadId: string,
  partNumbers: number[],
) {
  return presignMultipartParts(key, uploadId, partNumbers);
}

export async function completeUpload(
  key: string,
  uploadId: string,
  parts: { ETag: string; PartNumber: number }[],
) {
  return presignMultipartComplete(key, uploadId, parts);
}

export async function ensureUpload(url: string) {
  const key = keyFromUrl(url);
  if (!key) {
    throw new Error(`Cannot derive key from URL: ${url}`);
  }
  return ensureCdnObject(key);
}

export async function cancelMultipart(key: string, uploadId: string) {
  await abortMultipart(key, uploadId);
}

export async function deleteUploadByUrl(url: string) {
  const key = keyFromUrl(url);
  if (!key) {
    logger.warn({ url }, "[deleteUploadByUrl] URL is not an R2 key");
    return { deleted: 0, failed: 0, skipped: true };
  }
  const result = await deleteObjectFromBoth(key);
  if (!result.privateDeleted) {
    logger.warn({ key }, "[deleteUploadByUrl] private delete failed");
    return { deleted: 0, failed: 1, skipped: false };
  }
  if (!result.cdnDeleted && !result.cdnSkipped) {
    logger.warn({ key }, "[deleteUploadByUrl] CDN delete failed");
  }
  return {
    deleted: result.cdnDeleted ? 2 : 1,
    failed: !result.cdnDeleted && !result.cdnSkipped ? 1 : 0,
    skipped: false,
  };
}
