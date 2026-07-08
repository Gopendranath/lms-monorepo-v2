import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as enrollmentController from "../../controllers/admin/enrollment.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get(
  "/",
  requirePermission("enrollment", "list"),
  enrollmentController.list,
);
router.post(
  "/",
  requirePermission("enrollment", "create"),
  enrollmentController.create,
);
router.patch(
  "/:id/approve",
  requirePermission("enrollment", "approve"),
  enrollmentController.approve,
);
router.delete(
  "/:id",
  requirePermission("enrollment", "delete"),
  enrollmentController.remove,
);

export default router;
