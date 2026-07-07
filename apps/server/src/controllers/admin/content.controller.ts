import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";

import { NotFoundError } from "../../lib/errors.js";

import * as contentService from "../../services/admin/content.service.js";

export const list: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, type, sectionId, search } = req.query as Record<
      string,
      string | undefined
    >;
    const result = await contentService.listContent({
      page: page === undefined ? undefined : Number(page),
      limit: limit === undefined ? undefined : Number(limit),
      type,
      sectionId,
      search,
    });
    res.status(200).json({ success: true, data: result });
  },
);

export const getById: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const item = await contentService.getContentById(req.params.id as string);
    if (!item) throw new NotFoundError("Content not found");
    res.status(200).json({ success: true, data: item });
  },
);

export const create: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const item = await contentService.createContent(req.body);
    res.status(201).json({ success: true, data: item });
  },
);

export const update: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const item = await contentService.updateContent(
      req.params.id as string,
      req.body,
    );
    if (!item) throw new NotFoundError("Content not found");
    res.status(200).json({ success: true, data: item });
  },
);

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const item = await contentService.deleteContent(req.params.id as string);
    if (!item) throw new NotFoundError("Content not found");
    res.status(200).json({ success: true, data: null });
  },
);

export const publish: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    res
      .status(200)
      .json({ success: true, data: { message: "Content published" } });
  },
);
