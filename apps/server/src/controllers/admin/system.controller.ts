import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";

import * as systemService from "../../services/admin/system.service.js";

export const getSettings: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const settings = await systemService.getSettings();
    res.status(200).json({ success: true, data: settings });
  },
);

export const updateSettings: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const settings = await systemService.updateSettings(req.body);
    res.status(200).json({ success: true, data: settings });
  },
);

export const getLogs: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, action } = req.query as Record<
      string,
      string | undefined
    >;
    const result = await systemService.getLogs({
      page: page === undefined ? undefined : Number(page),
      limit: limit === undefined ? undefined : Number(limit),
      action,
    });
    res.status(200).json({ success: true, data: result });
  },
);

export const getHealth: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const health = await systemService.getHealth();
    res.status(200).json({ success: true, data: health });
  },
);
