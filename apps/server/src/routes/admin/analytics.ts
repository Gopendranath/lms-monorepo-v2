import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as analyticsController from "../../controllers/admin/analytics.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get(
  "/overview",
  requirePermission("analytics", "read"),
  analyticsController.overview,
);
router.get(
  "/users",
  requirePermission("analytics", "read"),
  analyticsController.users,
);
router.get(
  "/courses",
  requirePermission("analytics", "read"),
  analyticsController.courses,
);
router.get(
  "/revenue",
  requirePermission("analytics", "read"),
  analyticsController.revenue,
);
router.get(
  "/export",
  requirePermission("analytics", "export"),
  analyticsController.exportReport,
);

export default router;
