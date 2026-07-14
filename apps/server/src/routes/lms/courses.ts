import { Router, type IRouter } from "express";
import * as courseController from "../../controllers/lms/course.controller.js";

const router: IRouter = Router();

router.get("/", ...courseController.list);
router.get("/:id", courseController.preview);

export default router;
