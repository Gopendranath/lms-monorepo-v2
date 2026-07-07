import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";

import { NotFoundError } from "../../lib/errors.js";

import * as enrollmentService from "../../services/admin/enrollment.service.js";

export const list: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, status, courseId, userId } = req.query as Record<
      string,
      string | undefined
    >;
    const result = await enrollmentService.listEnrollments({
      page: page === undefined ? undefined : Number(page),
      limit: limit === undefined ? undefined : Number(limit),
      status,
      courseId,
      userId,
    });
    res.status(200).json({ success: true, data: result });
  },
);

export const create: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const enrollment = await enrollmentService.createEnrollment(req.body);
    res.status(201).json({ success: true, data: enrollment });
  },
);

export const approve: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const enrollment = await enrollmentService.approveEnrollment(
      req.params.id as string,
      req.body.status,
    );
    if (!enrollment) throw new NotFoundError("Enrollment not found");
    res.status(200).json({ success: true, data: enrollment });
  },
);

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const enrollment = await enrollmentService.removeEnrollment(
      req.params.id as string,
    );
    if (!enrollment) throw new NotFoundError("Enrollment not found");
    res.status(200).json({ success: true, data: null });
  },
);
