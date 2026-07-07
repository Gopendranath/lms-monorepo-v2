import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as enrollmentController from "../../controllers/admin/enrollment.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requireRole("superadmin", "admin"), enrollmentController.list);
router.post(
  "/",
  requireRole("superadmin", "admin"),
  enrollmentController.create,
);
router.patch(
  "/:id/approve",
  requireRole("superadmin", "admin"),
  enrollmentController.approve,
);
router.delete(
  "/:id",
  requireRole("superadmin", "admin"),
  enrollmentController.remove,
);

export default router;
