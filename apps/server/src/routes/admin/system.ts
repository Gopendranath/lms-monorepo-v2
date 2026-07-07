import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as systemController from "../../controllers/admin/system.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get(
  "/settings",
  requireRole("superadmin", "admin"),
  systemController.getSettings,
);
router.patch(
  "/settings",
  requireRole("superadmin"),
  systemController.updateSettings,
);
router.get("/logs", requireRole("superadmin"), systemController.getLogs);
router.get(
  "/health",
  requireRole("superadmin", "admin"),
  systemController.getHealth,
);

export default router;
