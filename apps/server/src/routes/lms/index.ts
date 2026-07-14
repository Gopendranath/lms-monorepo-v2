import { Router, type IRouter } from "express";
import courses from "./courses.js";
import enrollments from "./enrollments.js";
import payments from "./payments.js";

const router: IRouter = Router();

router.use("/courses", courses);
router.use("/enrollments", enrollments);
router.use("/payments", payments);

export default router;
