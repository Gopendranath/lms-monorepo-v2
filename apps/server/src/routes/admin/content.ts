import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as contentController from "../../controllers/admin/content.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get(
  "/",
  requirePermission("content", "read"),
  ...contentController.list,
);
router.get(
  "/:id",
  requirePermission("content", "read"),
  contentController.getById,
);

router.get(
  "/:id/processing",
  requirePermission("content", "read"),
  contentController.processing,
);
router.get(
  "/:id/processing/stream",
  requirePermission("content", "read"),
  contentController.processingStream,
);
router.post(
  "/:id/retry-video",
  requirePermission("content", "update"),
  contentController.retryProcessing,
);
router.patch(
  "/:id",
  requirePermission("content", "update"),
  ...contentController.update,
);
router.delete(
  "/:id",
  requirePermission("content", "delete"),
  contentController.remove,
);
router.post(
  "/:id/publish",
  requirePermission("content", "publish"),
  contentController.publish,
);
router.post(
  "/:id/move",
  requirePermission("content", "update"),
  ...contentController.move,
);
router.get(
  "/:id/markdown",
  requirePermission("content", "read"),
  contentController.getMarkdown,
);
router.get(
  "/:id/quiz-json",
  requirePermission("content", "read"),
  contentController.getQuizJson,
);
router.get(
  "/:id/capstone-config",
  requirePermission("content", "read"),
  contentController.getCapstoneConfig,
);
router.get(
  "/:id/description-markdown",
  requirePermission("content", "read"),
  contentController.getDescriptionMarkdown,
);

export default router;
