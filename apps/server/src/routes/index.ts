import { Router, type IRouter } from "express";
import health from "./health.js";
import storage from "./storage.js";
import admin from "./admin/index.js";
import debug from "./debug.js";
import lms from "./lms/index.js";

const router: IRouter = Router();

router.use("/health", health);
router.use("/storage", storage);
router.use("/admin", admin);
router.use("/debug", debug);
router.use("/lms", lms);

export default router;
