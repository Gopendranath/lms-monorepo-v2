import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requirePermission } from "../../middleware/require-permission.js";
import * as userController from "../../controllers/admin/user.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requirePermission("user", "list"), userController.list);
router.get("/:id", requirePermission("user", "get"), userController.getById);
router.post("/", requirePermission("user", "create"), userController.create);
router.patch(
  "/:id",
  requirePermission("user", "update"),
  userController.update,
);
router.delete(
  "/:id",
  requirePermission("user", "delete"),
  userController.remove,
);
router.patch(
  "/:id/role",
  requirePermission("user", "set-role"),
  userController.setRole,
);
router.post(
  "/:id/ban",
  requirePermission("user", "ban"),
  userController.toggleBan,
);

export default router;
