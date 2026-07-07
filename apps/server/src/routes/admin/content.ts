import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as contentController from "../../controllers/admin/content.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requireRole("superadmin", "admin"), contentController.list);
router.get(
  "/:id",
  requireRole("superadmin", "admin"),
  contentController.getById,
);
router.post("/", requireRole("superadmin", "admin"), contentController.create);
router.patch(
  "/:id",
  requireRole("superadmin", "admin"),
  contentController.update,
);
router.delete(
  "/:id",
  requireRole("superadmin", "admin"),
  contentController.remove,
);
router.post(
  "/:id/publish",
  requireRole("superadmin", "admin"),
  contentController.publish,
);

export default router;
