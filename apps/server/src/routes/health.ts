import { Router, type IRouter } from "express";
import { redis } from "@lms/redis";
import { r2Bucket } from "@lms/object";
import { asyncHandler } from "../lib/async-handler.js";

const router: IRouter = Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const redisPing = await redis
      .ping()
      .then(() => "ok")
      .catch((e: Error) => `down: ${e.message}`);

    const r2Status = r2Bucket ? "configured" : "not configured";

    res.status(200).json({
      success: true,
      data: {
        status: "ok",
        redis: redisPing,
        r2: r2Status,
        timestamp: new Date().toISOString(),
      },
    });
  }),
);

export default router;
