import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as roleController from "../../controllers/admin/role.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requirePermission("admin", "list"), roleController.list);
router.get("/:id", requirePermission("admin", "list"), roleController.getById);
router.post("/", requirePermission("admin", "create"), roleController.create);
router.patch(
  "/:id",
  requirePermission("admin", "update"),
  roleController.update,
);
router.delete(
  "/:id",
  requirePermission("admin", "delete"),
  roleController.remove,
);

export default router;
