import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import { NotFoundError } from "../../lib/errors.js";
import {
  createSectionSchema,
  listSectionsQuerySchema,
  reorderSectionsSchema,
  updateSectionSchema,
  type ReorderSectionsInput,
} from "@lms/types";
import * as sectionService from "../../services/admin/section.service.js";

export const list: RequestHandler[] = [
  validate(listSectionsQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const courseId = req.params.courseId as string;
    const { page, limit } = req.query as unknown as {
      page?: number;
      limit?: number;
    };
    const result = await sectionService.listSections({
      courseId,
      page,
      limit,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const getById: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const section = await sectionService.getSectionById(
      req.params.id as string,
    );
    if (!section) throw new NotFoundError("Section not found");
    res.status(200).json({ success: true, data: section });
  },
);

export const create: RequestHandler[] = [
  validate(createSectionSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const courseId = req.params.courseId as string;
    const section = await sectionService.createSection(courseId, req.body);
    res.status(201).json({ success: true, data: section });
  }),
];

export const update: RequestHandler[] = [
  validate(updateSectionSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const section = await sectionService.updateSection(
      req.params.id as string,
      req.body,
    );
    if (!section) throw new NotFoundError("Section not found");
    res.status(200).json({ success: true, data: section });
  }),
];

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const section = await sectionService.deleteSection(req.params.id as string);
    if (!section) throw new NotFoundError("Section not found");
    res.status(200).json({ success: true, data: null });
  },
);

export const reorder: RequestHandler[] = [
  validate(reorderSectionsSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const courseId = req.params.courseId as string;
    const { orderedIds } = req.body as ReorderSectionsInput;
    const items = await sectionService.reorderSections(courseId, orderedIds);
    res.status(200).json({ success: true, data: items });
  }),
];
