import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireSuperadmin } from "../../middleware/require-superadmin.js";
import * as permissionController from "../../controllers/admin/permission.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

// Current user's effective permissions (used for client-side gating).
router.get("/me", permissionController.me);

// Per-user permission management (superadmin only).
router.get("/users", requireSuperadmin, permissionController.listUsers);
router.get("/user/:userId", requireSuperadmin, permissionController.getUser);
router.put(
  "/user/:userId",
  requireSuperadmin,
  ...permissionController.updateUser,
);
router.post(
  "/user/:userId/reset",
  requireSuperadmin,
  permissionController.resetUser,
);

export default router;
