import type { Stripe } from "@lms/stripe";
import { prisma } from "@lms/db";
import { stripe } from "@lms/stripe";
import { env } from "../../config/env.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../lib/errors.js";
import { logger } from "../../lib/logger.js";

const ACTIVE_ENROLLMENT_STATUSES = ["active", "completed"] as const;

/**
 * Payment methods offered in Checkout. Stripe only renders methods that are
 * (a) enabled in the dashboard AND (b) listed here — wallet methods like
 * Apple Pay / Google Pay / Link are auto-included whenever `card` is.
 * Add more as we onboard regions: `paypal`, `klarna`, `ideal`, `sepa_debit`,
 * `alipay`, `wechat_pay`, etc.
 */
const CHECKOUT_PAYMENT_METHODS: Stripe.Checkout.SessionCreateParams.PaymentMethodType[] =
  ["card", "upi"];

type ActiveEnrollmentStatus = (typeof ACTIVE_ENROLLMENT_STATUSES)[number];

function isActiveStatus(status: string): status is ActiveEnrollmentStatus {
  return (ACTIVE_ENROLLMENT_STATUSES as readonly string[]).includes(status);
}

function getLmsWebOrigin(): string {
  const fromEnv = env.LMS_WEB_URL;
  if (fromEnv) return fromEnv;
  const corsOrigin = env.CORS_ORIGIN[0];
  return corsOrigin ?? "http://localhost:3002";
}

export interface CreateCheckoutResult {
  url: string;
  sessionId: string;
  paymentId: string;
}

export async function createCheckoutSession(params: {
  userId: string;
  courseId: string;
}): Promise<CreateCheckoutResult> {
  const course = await prisma.course.findFirst({
    where: { id: params.courseId, published: true, archived: false },
    select: { id: true, title: true, price: true },
  });
  if (!course) {
    throw new NotFoundError("Course not found or not available");
  }
  if (course.price <= 0) {
    throw new ValidationError("Course is free, no payment required");
  }

  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { id: true, email: true },
  });
  if (!user) {
    throw new NotFoundError("User not found");
  }

  const existing = await prisma.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId: params.userId,
        courseId: params.courseId,
      },
    },
    select: { id: true, status: true },
  });
  if (existing && isActiveStatus(existing.status)) {
    throw new ConflictError("Already enrolled in this course");
  }

  const origin = getLmsWebOrigin();
  const successUrl = `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${origin}/checkout/failed?course_id=${course.id}`;

  // Reuse an open Stripe session for the same user/course if one already
  // exists and is still payable. Avoids spamming Stripe on double-clicks.
  const openPayment = await prisma.payment.findFirst({
    where: {
      userId: params.userId,
      courseId: params.courseId,
      status: "pending",
      stripeSessionId: { not: null },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      stripeSessionId: true,
      enrollmentId: true,
    },
  });

  if (openPayment?.stripeSessionId) {
    try {
      const existingSession = await stripe.checkout.sessions.retrieve(
        openPayment.stripeSessionId,
      );
      const isOpen =
        existingSession.status === "open" &&
        (!existingSession.expires_at ||
          existingSession.expires_at * 1000 > Date.now());
      if (isOpen && existingSession.url) {
        return {
          url: existingSession.url,
          sessionId: existingSession.id,
          paymentId: openPayment.id,
        };
      }
    } catch (err) {
      logger.warn(
        { err, sessionId: openPayment.stripeSessionId },
        "failed to reuse existing checkout session, creating new one",
      );
    }
  }

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    payment_method_types: CHECKOUT_PAYMENT_METHODS,
    customer_email: user.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: Math.round(course.price * 100),
          product_data: {
            name: course.title,
            description: `Enrollment in ${course.title}`,
          },
        },
      },
    ],
    payment_intent_data: {
      // Propagate metadata onto the PaymentIntent so the
      // `payment_intent.succeeded` webhook (the real activation event
      // for async methods like UPI) can find the right user + course.
      metadata: {
        userId: params.userId,
        courseId: params.courseId,
      },
    },
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: params.userId,
    metadata: {
      userId: params.userId,
      courseId: params.courseId,
    },
  });

  if (!session.url) {
    throw new ValidationError("Stripe did not return a checkout URL");
  }

  const result = await prisma.$transaction(async (tx) => {
    const enrollment = await tx.enrollment.upsert({
      where: {
        userId_courseId: {
          userId: params.userId,
          courseId: params.courseId,
        },
      },
      update: { status: "pending_payment" },
      create: {
        userId: params.userId,
        courseId: params.courseId,
        status: "pending_payment",
      },
      select: { id: true },
    });

    const payment = await tx.payment.upsert({
      where: { stripeSessionId: session.id },
      update: {
        amount: course.price,
        status: "pending",
        enrollmentId: enrollment.id,
        stripeEventId: null,
        failureReason: null,
      },
      create: {
        userId: params.userId,
        courseId: params.courseId,
        enrollmentId: enrollment.id,
        amount: course.price,
        currency: "usd",
        status: "pending",
        stripeSessionId: session.id,
      },
      select: { id: true },
    });

    return { paymentId: payment.id, enrollmentId: enrollment.id };
  });

  return {
    url: session.url,
    sessionId: session.id,
    paymentId: result.paymentId,
  };
}

export interface CheckoutSessionStatus {
  status: "active" | "pending_payment" | "expired";
  courseId: string;
  enrollmentId: string | null;
}

export async function getCheckoutStatus(params: {
  userId: string;
  sessionId: string;
}): Promise<CheckoutSessionStatus> {
  const session = await stripe.checkout.sessions.retrieve(params.sessionId);
  const courseId = session.metadata?.courseId;
  const sessionUserId = session.metadata?.userId;
  if (!courseId || !sessionUserId || sessionUserId !== params.userId) {
    throw new NotFoundError("Checkout session not found");
  }

  const payment = await prisma.payment.findUnique({
    where: { stripeSessionId: session.id },
    select: {
      id: true,
      enrollmentId: true,
      status: true,
    },
  });

  // Self-heal: Stripe is the source of truth. If the session is already
  // `paid` upstream but our DB row is still `pending`, the webhook either
  // never reached us, failed signature verification, or is still in flight.
  // Activate the enrollment from here so the user is not stuck on the
  // success page. The transaction re-checks status so we cannot race the
  // webhook handler (idempotent).
  if (session.payment_status === "paid") {
    if (payment && payment.status !== "succeeded") {
      logger.warn(
        {
          sessionId: session.id,
          paymentId: payment.id,
          userId: params.userId,
          courseId,
        },
        "checkout status: stripe paid but db pending, self-healing from status endpoint",
      );
      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : (session.payment_intent?.id ?? null);
      const amount =
        typeof session.amount_total === "number"
          ? session.amount_total / 100
          : null;
      await prisma.$transaction(async (tx) => {
        const fresh = await tx.payment.findUnique({
          where: { id: payment.id },
          select: { id: true, status: true, enrollmentId: true },
        });
        if (!fresh || fresh.status === "succeeded") return;
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "succeeded",
            ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {}),
            ...(amount !== null ? { amount } : {}),
            failureReason: null,
          },
        });
        await tx.enrollment.update({
          where: {
            userId_courseId: { userId: params.userId, courseId },
          },
          data: { status: "active", progress: 0 },
        });
      });
    }
    return {
      status: "active",
      courseId,
      enrollmentId: payment?.enrollmentId ?? null,
    };
  }

  if (session.status === "expired") {
    return {
      status: "expired",
      courseId,
      enrollmentId: payment?.enrollmentId ?? null,
    };
  }

  return {
    status: "pending_payment",
    courseId,
    enrollmentId: payment?.enrollmentId ?? null,
  };
}

export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      await handleCheckoutSessionCompleted(session, event.id);
      return;
    }
    case "checkout.session.expired": {
      const session = event.data.object as Stripe.Checkout.Session;
      await handleCheckoutSessionExpired(session, event.id);
      return;
    }
    case "checkout.session.async_payment_failed": {
      const session = event.data.object as Stripe.Checkout.Session;
      await handleCheckoutSessionExpired(session, event.id);
      return;
    }
    case "payment_intent.succeeded": {
      const intent = event.data.object as Stripe.PaymentIntent;
      await handlePaymentIntentSucceeded(intent, event.id);
      return;
    }
    case "payment_intent.payment_failed": {
      const intent = event.data.object as Stripe.PaymentIntent;
      await handlePaymentIntentFailed(intent, event.id);
      return;
    }
    default:
      logger.debug(
        { type: event.type, id: event.id },
        "stripe: ignoring unhandled event type",
      );
  }
}

async function handleCheckoutSessionCompleted(
  session: Stripe.Checkout.Session,
  eventId: string,
): Promise<void> {
  const userId = session.metadata?.userId;
  const courseId = session.metadata?.courseId;
  if (!userId || !courseId) {
    logger.warn(
      { sessionId: session.id, eventId },
      "stripe: checkout.session.completed missing metadata",
    );
    return;
  }

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : (session.payment_intent?.id ?? null);

  const amount =
    typeof session.amount_total === "number"
      ? session.amount_total / 100
      : null;

  try {
    await prisma.$transaction(async (tx) => {
      // Idempotency: bail out if we've already processed this event.
      const existing = await tx.payment.findUnique({
        where: { stripeSessionId: session.id },
        select: { id: true, status: true, stripeEventId: true },
      });
      if (!existing) {
        logger.warn(
          { sessionId: session.id, eventId },
          "stripe: payment row not found for completed session",
        );
        return;
      }
      if (existing.stripeEventId === eventId) {
        logger.info(
          { sessionId: session.id, eventId },
          "stripe: duplicate event ignored",
        );
        return;
      }
      if (existing.status === "succeeded") {
        logger.info(
          { sessionId: session.id, eventId },
          "stripe: payment already succeeded, only recording event id",
        );
        await tx.payment.update({
          where: { id: existing.id },
          data: { stripeEventId: eventId },
        });
        return;
      }

      // For sync methods (card) the session is "paid" right now and we can
      // activate the enrollment immediately. For async methods (UPI) the
      // session is "complete" but `payment_status` is still "unpaid" — we
      // just record the intent linkage here and wait for the
      // `payment_intent.succeeded` event to do the actual activation.
      const isPaid = session.payment_status === "paid";
      if (!isPaid) {
        logger.info(
          {
            sessionId: session.id,
            eventId,
            paymentStatus: session.payment_status,
            paymentIntentId,
          },
          "stripe: checkout completed, waiting for payment_intent.succeeded",
        );
        await tx.payment.update({
          where: { id: existing.id },
          data: {
            ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {}),
            stripeEventId: eventId,
            ...(amount !== null ? { amount } : {}),
          },
        });
        return;
      }

      await tx.payment.update({
        where: { id: existing.id },
        data: {
          status: "succeeded",
          stripeEventId: eventId,
          ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {}),
          ...(amount !== null ? { amount } : {}),
          failureReason: null,
        },
      });

      await tx.enrollment.update({
        where: {
          userId_courseId: { userId, courseId },
        },
        data: { status: "active", progress: 0 },
      });
    });
    logger.info(
      { sessionId: session.id, eventId, userId, courseId },
      "stripe: checkout completed, enrollment activated",
    );
  } catch (err) {
    logger.error(
      { err, sessionId: session.id, eventId },
      "stripe: failed to process checkout.session.completed",
    );
    throw err;
  }
}

async function handlePaymentIntentSucceeded(
  intent: Stripe.PaymentIntent,
  eventId: string,
): Promise<void> {
  const userId = intent.metadata?.userId;
  const courseId = intent.metadata?.courseId;
  if (!userId || !courseId) {
    logger.warn(
      { paymentIntentId: intent.id, eventId },
      "stripe: payment_intent.succeeded missing metadata",
    );
    return;
  }

  const amount = typeof intent.amount === "number" ? intent.amount / 100 : null;

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findFirst({
        where: {
          OR: [
            { stripePaymentId: intent.id },
            {
              userId,
              courseId,
              status: "pending",
            },
          ],
        },
        orderBy: { createdAt: "desc" },
        select: { id: true, status: true, stripeEventId: true },
      });

      if (!existing) {
        logger.warn(
          { paymentIntentId: intent.id, eventId, userId, courseId },
          "stripe: payment row not found for succeeded intent",
        );
        return;
      }
      if (existing.stripeEventId === eventId) {
        logger.info(
          { paymentIntentId: intent.id, eventId },
          "stripe: duplicate intent event ignored",
        );
        return;
      }
      if (existing.status === "succeeded") {
        logger.info(
          { paymentIntentId: intent.id, eventId },
          "stripe: payment already succeeded, only recording event id",
        );
        await tx.payment.update({
          where: { id: existing.id },
          data: { stripeEventId: eventId },
        });
        return;
      }

      await tx.payment.update({
        where: { id: existing.id },
        data: {
          status: "succeeded",
          stripeEventId: eventId,
          stripePaymentId: intent.id,
          ...(amount !== null ? { amount } : {}),
          failureReason: null,
        },
      });

      await tx.enrollment.update({
        where: {
          userId_courseId: { userId, courseId },
        },
        data: { status: "active", progress: 0 },
      });
    });
    logger.info(
      {
        paymentIntentId: intent.id,
        eventId,
        userId,
        courseId,
      },
      "stripe: payment intent succeeded, enrollment activated",
    );
  } catch (err) {
    logger.error(
      { err, paymentIntentId: intent.id, eventId },
      "stripe: failed to process payment_intent.succeeded",
    );
    throw err;
  }
}

async function handleCheckoutSessionExpired(
  session: Stripe.Checkout.Session,
  eventId: string,
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.payment.findUnique({
        where: { stripeSessionId: session.id },
        select: { id: true, status: true, stripeEventId: true },
      });
      if (!existing) {
        logger.warn(
          { sessionId: session.id, eventId },
          "stripe: payment row not found for expired session",
        );
        return;
      }
      if (existing.stripeEventId === eventId) {
        return;
      }
      if (existing.status === "succeeded") {
        // Don't downgrade a successful payment on a stray expired event.
        return;
      }
      await tx.payment.update({
        where: { id: existing.id },
        data: {
          status: "failed",
          stripeEventId: eventId,
          failureReason: "Checkout session expired",
        },
      });
    });
  } catch (err) {
    logger.error(
      { err, sessionId: session.id, eventId },
      "stripe: failed to process checkout.session.expired",
    );
    throw err;
  }
}

async function handlePaymentIntentFailed(
  intent: Stripe.PaymentIntent,
  eventId: string,
): Promise<void> {
  if (!intent.id) return;
  try {
    await prisma.payment.updateMany({
      where: { stripePaymentId: intent.id, status: { not: "succeeded" } },
      data: {
        status: "failed",
        stripeEventId: eventId,
        failureReason: intent.last_payment_error?.message ?? "Payment failed",
      },
    });
  } catch (err) {
    logger.error(
      { err, paymentIntentId: intent.id, eventId },
      "stripe: failed to process payment_intent.payment_failed",
    );
    throw err;
  }
}
