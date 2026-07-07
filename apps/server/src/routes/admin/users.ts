import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as userController from "../../controllers/admin/user.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requireRole("superadmin", "admin"), userController.list);
router.get("/:id", requireRole("superadmin", "admin"), userController.getById);
router.post("/", requireRole("superadmin"), userController.create);
router.patch("/:id", requireRole("superadmin", "admin"), userController.update);
router.delete("/:id", requireRole("superadmin"), userController.remove);
router.patch("/:id/role", requireRole("superadmin"), userController.setRole);
router.post(
  "/:id/ban",
  requireRole("superadmin", "admin"),
  userController.toggleBan,
);

export default router;
