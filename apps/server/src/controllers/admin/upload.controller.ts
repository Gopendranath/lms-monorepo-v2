import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import {
  completeMultipartSchema,
  deleteUploadSchema,
  ensureUploadSchema,
  multipartPartUrlSchema,
  presignMultipartSchema,
  presignUploadSchema,
  type CompleteMultipartInput,
  type DeleteUploadInput,
  type EnsureUploadInput,
  type MultipartPartUrlInput,
  type PresignMultipartInput,
  type PresignUploadInput,
} from "@lms/types";
import * as uploadService from "../../services/admin/upload.service.js";

const MULTIPART_THRESHOLD = 50 * 1024 * 1024; // 50 MB
const PART_SIZE = 8 * 1024 * 1024; // 8 MB
const MAX_PARTS = 10000; // S3 hard limit

function partCountFor(size: number): number {
  if (size <= 0) return 1;
  return Math.min(MAX_PARTS, Math.ceil(size / PART_SIZE));
}

export const presign: RequestHandler[] = [
  validate(presignUploadSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const input = req.body as PresignUploadInput;
    if (input.size > MULTIPART_THRESHOLD) {
      const totalParts = partCountFor(input.size);
      const data = await uploadService.presignMultipartStart(
        { ...input, partSize: PART_SIZE } as PresignMultipartInput,
        PART_SIZE,
        totalParts,
      );
      res.status(200).json({
        success: true,
        data: {
          mode: "multipart" as const,
          ...data,
        },
      });
      return;
    }
    const data = await uploadService.presignSingle(input);
    res.status(200).json({
      success: true,
      data: { mode: "single" as const, ...data },
    });
  }),
];

export const presignMultipart: RequestHandler[] = [
  validate(presignMultipartSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const input = req.body as PresignMultipartInput;
    const totalParts = partCountFor(input.partSize ?? PART_SIZE);
    const data = await uploadService.presignMultipartStart(
      input,
      input.partSize ?? PART_SIZE,
      totalParts,
    );
    res.status(200).json({ success: true, data });
  }),
];

export const parts: RequestHandler[] = [
  validate(multipartPartUrlSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { key, uploadId, partNumbers } = req.body as MultipartPartUrlInput;
    const urls = await uploadService.presignMultipartExtraParts(
      key,
      uploadId,
      partNumbers,
    );
    res.status(200).json({ success: true, data: { urls } });
  }),
];

export const complete: RequestHandler[] = [
  validate(completeMultipartSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { key, uploadId, parts } = req.body as CompleteMultipartInput;
    const data = await uploadService.completeUpload(key, uploadId, parts);
    res.status(200).json({ success: true, data });
  }),
];

export const ensure: RequestHandler[] = [
  validate(ensureUploadSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { url } = req.body as EnsureUploadInput;
    const data = await uploadService.ensureUpload(url);
    res.status(200).json({ success: true, data });
  }),
];

export const remove: RequestHandler[] = [
  validate(deleteUploadSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const { url } = req.body as DeleteUploadInput;
    const data = await uploadService.deleteUploadByUrl(url);
    res.status(200).json({ success: true, data });
  }),
];
