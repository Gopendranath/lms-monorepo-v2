import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as courseController from "../../controllers/admin/course.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requireRole("superadmin", "admin"), courseController.list);
router.get(
  "/:id",
  requireRole("superadmin", "admin"),
  courseController.getById,
);
router.post("/", requireRole("superadmin", "admin"), courseController.create);
router.patch(
  "/:id",
  requireRole("superadmin", "admin"),
  courseController.update,
);
router.delete(
  "/:id",
  requireRole("superadmin", "admin"),
  courseController.remove,
);
router.post(
  "/:id/publish",
  requireRole("superadmin", "admin"),
  courseController.publish,
);
router.post(
  "/:id/archive",
  requireRole("superadmin", "admin"),
  courseController.archive,
);

export default router;
