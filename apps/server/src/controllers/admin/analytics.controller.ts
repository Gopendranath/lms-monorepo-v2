import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";

import * as analyticsService from "../../services/admin/analytics.service.js";

export const overview: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await analyticsService.getOverview();
    res.status(200).json({ success: true, data });
  },
);

export const users: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await analyticsService.getUserAnalytics();
    res.status(200).json({ success: true, data });
  },
);

export const courses: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await analyticsService.getCourseAnalytics();
    res.status(200).json({ success: true, data });
  },
);

export const revenue: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await analyticsService.getRevenueData();
    res.status(200).json({ success: true, data });
  },
);

export const exportReport: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const format = (req.query.format as "csv" | "json" | "pdf") || "csv";
    const data = await analyticsService.exportReport(format);
    res.status(200).json({ success: true, data });
  },
);
