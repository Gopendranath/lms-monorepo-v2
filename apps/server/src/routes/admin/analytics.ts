import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as analyticsController from "../../controllers/admin/analytics.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get(
  "/overview",
  requirePermission("admin", "list"),
  analyticsController.overview,
);
router.get(
  "/users",
  requirePermission("admin", "list"),
  analyticsController.users,
);
router.get(
  "/courses",
  requirePermission("admin", "list"),
  analyticsController.courses,
);
router.get(
  "/revenue",
  requirePermission("admin", "list"),
  analyticsController.revenue,
);
router.get(
  "/export",
  requirePermission("audit-log", "export"),
  analyticsController.exportReport,
);

export default router;
