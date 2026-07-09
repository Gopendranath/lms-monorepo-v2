import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as uploadController from "../../controllers/admin/upload.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.post(
  "/presign",
  requirePermission("content", "create"),
  ...uploadController.presign,
);
router.post(
  "/presign-multipart",
  requirePermission("content", "create"),
  ...uploadController.presignMultipart,
);
router.post(
  "/multipart/parts",
  requirePermission("content", "create"),
  ...uploadController.parts,
);
router.post(
  "/multipart/complete",
  requirePermission("content", "create"),
  ...uploadController.complete,
);
router.post(
  "/ensure",
  requirePermission("content", "update"),
  ...uploadController.ensure,
);
router.delete(
  "/",
  requirePermission("content", "update"),
  ...uploadController.remove,
);

export default router;
