import { Router, type IRouter } from "express";
import health from "./health.js";

const router: IRouter = Router();

router.use("/health", health);

export default router;
