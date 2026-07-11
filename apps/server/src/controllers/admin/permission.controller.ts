import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import {
  listUsersWithPermissionsQuerySchema,
  updateUserPermissionsSchema,
} from "@lms/types";
import * as permissionService from "../../services/admin/permission.service.js";

export const me: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const role = req.user?.role ?? null;
    const userId = req.userId;
    const permissions = await permissionService.getMyPermissions(role, userId);
    res.status(200).json({ success: true, data: { role, permissions } });
  },
);

export const listUsers: RequestHandler[] = [
  validate(listUsersWithPermissionsQuerySchema, "query"),
  asyncHandler(async (req: Request, res: Response) => {
    const users = await permissionService.listAllUsersWithPermissions(
      req.query as never,
    );
    res.status(200).json({ success: true, data: users });
  }),
];

export const getUser: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.params.userId as string;
    const data = await permissionService.getUserPermissionsMap(userId);
    res.status(200).json({ success: true, data });
  },
);

export const updateUser: RequestHandler[] = [
  validate(updateUserPermissionsSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.params.userId as string;
    const rows = await permissionService.updateUserPermissions(
      userId,
      req.body,
    );
    res.status(200).json({ success: true, data: rows });
  }),
];

export const resetUser: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.params.userId as string;
    const rows =
      await permissionService.resetUserPermissionsToRoleDefault(userId);
    res.status(200).json({ success: true, data: rows });
  },
);
