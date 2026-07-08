import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import {
  createUserSchema,
  updateUserSchema,
  setUserRoleSchema,
  toggleUserBanSchema,
  listUsersQuerySchema,
  type ListUsersQuery,
} from "@lms/types";
import * as userService from "../../services/admin/user.service.js";

export const list: RequestHandler[] = [
  validate(listUsersQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, role, search } =
      req.query as unknown as ListUsersQuery;
    const result = await userService.listUsers({
      page,
      limit,
      role,
      search,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const getById: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const user = await userService.getUserById(req.params.id as string);
    res.status(200).json({ success: true, data: user });
  },
);

export const create: RequestHandler[] = [
  validate(createUserSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const user = await userService.createUser(req.body);
    res.status(201).json({ success: true, data: user });
  }),
];

export const update: RequestHandler[] = [
  validate(updateUserSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const user = await userService.updateUser(
      req.params.id as string,
      req.body,
    );
    res.status(200).json({ success: true, data: user });
  }),
];

export const remove: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await userService.deleteUser(req.params.id as string, req.userId);
    res.status(200).json({ success: true, data: null });
  },
);

export const setRole: RequestHandler[] = [
  validate(setUserRoleSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const user = await userService.setUserRole(
      req.params.id as string,
      req.body,
      req.userId,
    );
    res.status(200).json({ success: true, data: user });
  }),
];

export const toggleBan: RequestHandler[] = [
  validate(toggleUserBanSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const user = await userService.toggleUserBan(
      req.params.id as string,
      req.body,
    );
    res.status(200).json({ success: true, data: user });
  }),
];
