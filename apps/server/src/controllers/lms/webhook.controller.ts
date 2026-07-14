import type { RequestHandler } from "express";
import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";
import { handleStripeError } from "@lms/stripe/error-handler";
import { stripe } from "@lms/stripe";
import * as paymentService from "../../services/lms/payment.service.js";
import { AppError } from "../../lib/errors.js";

/**
 * Stripe webhook handler. MUST be mounted on a route that receives the raw
 * (unparsed) request body — see `app.ts` where this route is registered
 * before `express.json()`. Signature verification relies on the raw bytes.
 */
export const stripeWebhook: RequestHandler = async (req, res) => {
  const body = req.body as Buffer | undefined;
  logger.info(
    {
      method: req.method,
      url: req.url,
      hasSignature: Boolean(req.headers["stripe-signature"]),
      bodyBytes: body?.length ?? 0,
      contentType: req.headers["content-type"],
    },
    "stripe webhook: received request",
  );
  const signature = req.headers["stripe-signature"];
  if (!signature || typeof signature !== "string") {
    logger.warn("stripe webhook: missing signature header");
    res
      .status(400)
      .json({ success: false, error: { message: "Missing signature" } });
    return;
  }

  if (!env.STRIPE_WEBHOOK_SECRET) {
    logger.error("stripe webhook: STRIPE_WEBHOOK_SECRET not configured");
    res.status(500).json({
      success: false,
      error: { message: "Webhook secret not configured" },
    });
    return;
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      req.body as Buffer,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    const normalized = handleStripeError(err);
    const statusCode = normalized?.statusCode ?? 400;
    const message = normalized?.message ?? "Invalid signature";
    logger.warn({ err }, "stripe webhook: signature verification failed");
    res.status(statusCode).json({ success: false, error: { message } });
    return;
  }

  try {
    await paymentService.handleStripeEvent(event);
  } catch (err) {
    // 5xx → Stripe will retry. 4xx → permanent error, do not retry.
    logger.error(
      { err, eventId: event.id, type: event.type },
      "stripe webhook: handler threw",
    );
    if (err instanceof AppError && err.statusCode < 500) {
      res.status(err.statusCode).json({
        success: false,
        error: { message: err.message },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: { message: "Webhook handler failed" },
    });
    return;
  }

  res.status(200).json({ success: true, data: { received: true } });
};
