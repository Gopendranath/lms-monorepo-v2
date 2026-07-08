import Stripe from "stripe";
import type { NormalizedError } from "@lms/types/errors";

export function handleStripeError(err: unknown): NormalizedError | null {
  if (err instanceof Stripe.errors.StripeError) {
    const statusCode = err.statusCode ?? 500;

    switch (err.type) {
      case "StripeCardError":
        return { statusCode: 402, message: "Payment card declined" };
      case "StripeInvalidRequestError":
        return { statusCode: 400, message: "Invalid payment request" };
      case "StripeAuthenticationError":
        return {
          statusCode: 500,
          message: "Payment service authentication failed",
        };
      case "StripeRateLimitError":
        return {
          statusCode: 429,
          message: "Payment service rate limit exceeded",
        };
      case "StripeAPIError":
        return {
          statusCode: 502,
          message: "Payment service temporarily unavailable",
        };
      case "StripeConnectionError":
        return {
          statusCode: 503,
          message: "Payment service connection failed",
        };
      default:
        return {
          statusCode,
          message: err.message || "Payment processing error",
        };
    }
  }
  return null;
}
