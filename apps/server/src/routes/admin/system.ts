import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as systemController from "../../controllers/admin/system.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get(
  "/settings",
  requirePermission("system", "read"),
  systemController.getSettings,
);
router.patch(
  "/settings",
  requirePermission("system", "update"),
  systemController.updateSettings,
);
router.get(
  "/logs",
  requirePermission("audit-log", "read"),
  systemController.getLogs,
);
router.get(
  "/health",
  requirePermission("system", "read"),
  systemController.getHealth,
);

export default router;
