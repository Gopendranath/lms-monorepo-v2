import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as courseController from "../../controllers/admin/course.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requirePermission("course", "list"), courseController.list);
router.get(
  "/:id",
  requirePermission("course", "get"),
  courseController.getById,
);
router.post(
  "/",
  requirePermission("course", "create"),
  courseController.create,
);
router.patch(
  "/:id",
  requirePermission("course", "update"),
  courseController.update,
);
router.delete(
  "/:id",
  requirePermission("course", "delete"),
  courseController.remove,
);
router.post(
  "/:id/publish",
  requirePermission("course", "publish"),
  courseController.publish,
);
router.post(
  "/:id/archive",
  requirePermission("course", "archive"),
  courseController.archive,
);

export default router;
