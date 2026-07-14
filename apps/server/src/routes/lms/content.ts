import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as contentController from "../../controllers/lms/content.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.patch(
  "/:contentId/timelines",
  requirePermission("video-timestamp", "edit"),
  ...contentController.updateTimelines,
);

export default router;
