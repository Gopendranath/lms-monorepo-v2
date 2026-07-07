import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";

import { NotFoundError } from "../../lib/errors.js";
import * as userService from "../../services/admin/user.service.js";

export const list: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const { page, limit, role, search } = req.query as Record<string, string>;
    const result = await userService.listUsers({
      page: Number(page),
      limit: Number(limit),
      role,
      search,
    });
    res.status(200).json({ success: true, data: result });
  },
);

export const getById: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.getUserById(req.params.id as string);
    if (!user) throw new NotFoundError("User not found");
    res.status(200).json({ success: true, data: user });
  },
);

export const create: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.createUser(req.body);
    res.status(201).json({ success: true, data: user });
  },
);

export const update: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.updateUser(
      req.params.id as string,
      req.body,
    );
    if (!user) throw new NotFoundError("User not found");
    res.status(200).json({ success: true, data: user });
  },
);

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.deleteUser(req.params.id as string);
    if (!user) throw new NotFoundError("User not found");
    res.status(200).json({ success: true, data: null });
  },
);

export const setRole: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.setUserRole(
      req.params.id as string,
      req.body.role,
    );
    if (!user) throw new NotFoundError("User not found");
    res.status(200).json({ success: true, data: user });
  },
);

export const toggleBan: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.toggleUserBan(
      req.params.id as string,
      req.body.banned,
    );
    if (!user) throw new NotFoundError("User not found");
    res.status(200).json({ success: true, data: user });
  },
);
