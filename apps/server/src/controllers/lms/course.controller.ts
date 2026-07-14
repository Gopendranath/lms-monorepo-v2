import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import { NotFoundError } from "../../lib/errors.js";
import { publicListCoursesQuerySchema } from "@lms/types";
import * as courseService from "../../services/lms/course.service.js";

export const list: RequestHandler[] = [
  validate(publicListCoursesQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, search } = req.query as unknown as {
      page?: number;
      limit?: number;
      search?: string;
    };
    const result = await courseService.listPublishedCourses({
      page,
      limit,
      search,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const preview: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.getPublishedCoursePreview(
      req.params.id as string,
    );
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: course });
  },
);
