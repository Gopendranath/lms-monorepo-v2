import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import { requireRole } from "../../middleware/require-role.js";
import * as roleController from "../../controllers/admin/role.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/", requireRole("superadmin", "admin"), roleController.list);
router.get("/:id", requireRole("superadmin", "admin"), roleController.getById);
router.post("/", requireRole("superadmin"), roleController.create);
router.patch("/:id", requireRole("superadmin"), roleController.update);
router.delete("/:id", requireRole("superadmin"), roleController.remove);

export default router;
