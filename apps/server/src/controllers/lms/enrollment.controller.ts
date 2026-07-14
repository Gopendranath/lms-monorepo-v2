import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import {
  enrollSchema,
  listMyEnrollmentsQuerySchema,
  unenrollSchema,
} from "@lms/types";
import * as enrollmentService from "../../services/lms/enrollment.service.js";

export const listMine: RequestHandler[] = [
  validate(listMyEnrollmentsQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required" },
      });
      return;
    }
    const { page, limit, status } = req.query as unknown as {
      page?: number;
      limit?: number;
      status?: string;
    };
    const result = await enrollmentService.listMyEnrollments({
      userId,
      page,
      limit,
      status,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const enroll: RequestHandler[] = [
  validate(enrollSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required" },
      });
      return;
    }
    const enrollment = await enrollmentService.enrollSelf({
      userId,
      courseId: req.body.courseId,
    });
    res.status(201).json({ success: true, data: enrollment });
  }),
];

export const unenroll: RequestHandler[] = [
  validate(unenrollSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      res.status(401).json({
        success: false,
        error: { message: "Authentication required" },
      });
      return;
    }
    const result = await enrollmentService.unenrollSelf({
      userId,
      courseId: req.body.courseId,
    });
    res.status(200).json({ success: true, data: result });
  }),
];
