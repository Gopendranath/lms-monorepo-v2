import { Router, type IRouter } from "express";
import { stripeWebhook } from "../../controllers/lms/webhook.controller.js";

const router: IRouter = Router();

/**
 * Stripe webhook. Mounted in `app.ts` BEFORE `express.json()` so the body
 * parser doesn't consume the raw bytes we need for signature verification.
 */
router.post("/stripe", stripeWebhook);

export default router;
