import { Router, type IRouter } from "express";
import { z } from "@lms/types";
import { asyncHandler } from "../lib/async-handler.js";
import { validate } from "../middleware/validate.js";
import { debugLog } from "../lib/debug-log.js";

/**
 * Debug log sink. The admin-web polling loop POSTs its breadcrumbs
 * here so the same ``tmp/debug/client.log`` file captures what the
 * browser saw, alongside the server's own ``worker.log`` /
 * ``mirror.log`` / ``status.log``. The endpoint requires no auth —
 * it is fire-and-forget and only appends to a local text file, but
 * we still validate the payload shape so a misbehaving client can't
 * fill the disk with arbitrary lines.
 */
const debugLogBodySchema = z.object({
  message: z.string().min(1).max(2_000),
});

const router: IRouter = Router();

router.post(
  "/log",
  validate(debugLogBodySchema),
  asyncHandler(async (req, res) => {
    const { message } = req.body as { message: string };
    void debugLog("client", message);
    res.status(204).send();
  }),
);

export default router;
