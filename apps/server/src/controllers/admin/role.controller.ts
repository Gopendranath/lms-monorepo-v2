import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";

import * as roleService from "../../services/admin/role.service.js";

export const list: RequestHandler = asyncHandler(
  async (_req: Request, res: Response) => {
    const result = await roleService.listRoles();
    res.status(200).json({ success: true, data: result });
  },
);

export const getById: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const role = await roleService.getRoleById(req.params.id as string);
    res.status(200).json({ success: true, data: role });
  },
);

export const create: RequestHandler = asyncHandler(
  async (_req: Request, _res: Response) => {
    await roleService.createRole();
  },
);

export const update: RequestHandler = asyncHandler(
  async (_req: Request, _res: Response) => {
    await roleService.updateRole();
  },
);

export const remove: RequestHandler = asyncHandler(
  async (_req: Request, _res: Response) => {
    await roleService.deleteRole();
  },
);
