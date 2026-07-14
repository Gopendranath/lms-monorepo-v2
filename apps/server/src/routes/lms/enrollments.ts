import { Router, type IRouter } from "express";
import { requireAuth } from "../../middleware/require-auth.js";
import * as enrollmentController from "../../controllers/lms/enrollment.controller.js";

const router: IRouter = Router();

router.use(requireAuth);

router.get("/me", ...enrollmentController.listMine);
router.post("/enroll", ...enrollmentController.enroll);
router.post("/unenroll", ...enrollmentController.unenroll);

export default router;
