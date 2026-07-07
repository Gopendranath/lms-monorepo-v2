import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as analyticsController from "../../controllers/admin/analytics.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get(
  "/overview",
  requireRole("superadmin", "admin"),
  analyticsController.overview,
);
router.get(
  "/users",
  requireRole("superadmin", "admin"),
  analyticsController.users,
);
router.get(
  "/courses",
  requireRole("superadmin", "admin"),
  analyticsController.courses,
);
router.get(
  "/revenue",
  requireRole("superadmin", "admin"),
  analyticsController.revenue,
);
router.get(
  "/export",
  requireRole("superadmin"),
  analyticsController.exportReport,
);

export default router;
