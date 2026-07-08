import { Router, type IRouter } from "express";
import health from "./health.js";
import admin from "./admin/index.js";

const router: IRouter = Router();

router.use("/health", health);
router.use("/admin", admin);

export default router;
