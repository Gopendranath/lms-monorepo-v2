import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";

import { NotFoundError } from "../../lib/errors.js";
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
    if (!role) throw new NotFoundError("Role not found");
    res.status(200).json({ success: true, data: role });
  },
);

export const create: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const role = await roleService.createRole(req.body);
    res.status(201).json({ success: true, data: role });
  },
);

export const update: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const role = await roleService.updateRole(
      req.params.id as string,
      req.body,
    );
    if (!role) throw new NotFoundError("Role not found or is a system role");
    res.status(200).json({ success: true, data: role });
  },
);

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const role = await roleService.deleteRole(req.params.id as string);
    if (!role) throw new NotFoundError("Role not found or is a system role");
    res.status(200).json({ success: true, data: null });
  },
);
