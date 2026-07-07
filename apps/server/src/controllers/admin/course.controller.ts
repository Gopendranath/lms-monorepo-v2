import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";

import { NotFoundError } from "../../lib/errors.js";

import * as courseService from "../../services/admin/course.service.js";

export const list: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const { published, archived, page, limit, authorId, search } =
      req.query as Record<string, string | undefined>;
    const result = await courseService.listCourses({
      published: published === undefined ? undefined : published === "true",
      archived: archived === undefined ? undefined : archived === "true",
      page: page === undefined ? undefined : Number(page),
      limit: limit === undefined ? undefined : Number(limit),
      authorId,
      search,
    });
    res.status(200).json({ success: true, data: result });
  },
);

export const getById: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.getCourseById(req.params.id as string);
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: course });
  },
);

export const create: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.createCourse({
      ...req.body,
      authorId: req.userId,
    });
    res.status(201).json({ success: true, data: course });
  },
);

export const update: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const course = await courseService.updateCourse(
      req.params.id as string,
      req.body,
    );
    if (!course) throw new NotFoundError("Course not found");
    res.status(200).json({ success: true, data: course });
  },
);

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
