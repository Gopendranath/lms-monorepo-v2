import type { Request, RequestHandler, Response } from "express";
import { asyncHandler } from "../../lib/async-handler.js";
import { validate } from "../../middleware/validate.js";
import { UnauthorizedError } from "../../lib/errors.js";
import { createCheckoutSchema } from "@lms/types";
import * as paymentService from "../../services/lms/payment.service.js";

export const createCheckout: RequestHandler[] = [
  validate(createCheckoutSchema),
  asyncHandler(async (req: Request, res: Response) => {
    const userId = req.userId;
    if (!userId) {
      throw new UnauthorizedError("Authentication required");
    }
    const result = await paymentService.createCheckoutSession({
      userId,
      courseId: req.body.courseId,
    });
    res.status(200).json({ success: true, data: result });
  }),
];

export const getCheckoutStatus: RequestHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.userId;
    const sessionId = req.query["session_id"];
    if (!userId) {
      throw new UnauthorizedError("Authentication required");
    }
    if (typeof sessionId !== "string" || sessionId.length === 0) {
      res.status(400).json({
        success: false,
        error: { message: "session_id is required" },
      });
      return;
    }
    const result = await paymentService.getCheckoutStatus({
      userId,
      sessionId,
    });
    res.status(200).json({ success: true, data: result });
  },
);
