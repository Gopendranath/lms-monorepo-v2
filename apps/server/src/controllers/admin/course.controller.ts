import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import { NotFoundError } from "../../lib/errors.js";
import {
  createCourseSchema,
  listCoursesQuerySchema,
  updateCourseSchema,
} from "@lms/types";
import * as courseService from "../../services/admin/course.service.js";

export const list: RequestHandler[] = [
  validate(listCoursesQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const { published, archived, page, limit, authorId, search } =
      req.query as unknown as {
        published?: boolean;
        archived?: boolean;
        page?: number;
        limit?: number;
        authorId?: string;
        search?: string;
      };
    const result = await courseService.listCourses({
      published,
      archived,
      page,
      limit,
      authorId,
      search,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const getById: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.getCourseById(req.params.id as string);
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: course });
  },
);

export const create: RequestHandler[] = [
  validate(createCourseSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const course = await courseService.createCourse({
      ...req.body,
      authorId: req.userId,
    });
    res.status(201).json({ success: true, data: course });
  }),
];

export const update: RequestHandler[] = [
  validate(updateCourseSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const course = await courseService.updateCourse(
      req.params.id as string,
      req.body,
    );
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: course });
  }),
];

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.deleteCourse(req.params.id as string);
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: null });
  },
);

export const publish: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.publishCourse(req.params.id as string);
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: course });
  },
);

export const archive: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.archiveCourse(req.params.id as string);
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: course });
  },
);
