import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as courseController from "../../controllers/admin/course.controller.js";
import * as sectionController from "../../controllers/admin/section.controller.js";
import * as contentController from "../../controllers/admin/content.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requirePermission("course", "read"), ...courseController.list);
router.get(
  "/:id",
  requirePermission("course", "read"),
  courseController.getById,
);
router.post(
  "/",
  requirePermission("course", "create"),
  ...courseController.create,
);
router.patch(
  "/:id",
  requirePermission("course", "update"),
  ...courseController.update,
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

// Nested section routes under a course
router.get(
  "/:courseId/sections",
  requirePermission("course", "read"),
  ...sectionController.list,
);
router.get(
  "/:courseId/sections/:id",
  requirePermission("course", "read"),
  sectionController.getById,
);
router.post(
  "/:courseId/sections",
  requirePermission("course", "update"),
  ...sectionController.create,
);
router.patch(
  "/:courseId/sections/:id",
  requirePermission("course", "update"),
  ...sectionController.update,
);
router.delete(
  "/:courseId/sections/:id",
  requirePermission("course", "update"),
  sectionController.remove,
);
router.post(
  "/:courseId/sections/reorder",
  requirePermission("course", "update"),
  ...sectionController.reorder,
);

// Nested content routes under a section
router.get(
  "/:courseId/sections/:sectionId/contents",
  requirePermission("content", "read"),
  ...contentController.listBySection,
);
router.post(
  "/:courseId/sections/:sectionId/contents",
  requirePermission("content", "create"),
  ...contentController.createForSection,
);
router.post(
  "/:courseId/sections/:sectionId/contents/reorder",
  requirePermission("content", "update"),
  ...contentController.reorder,
);

export default router;
