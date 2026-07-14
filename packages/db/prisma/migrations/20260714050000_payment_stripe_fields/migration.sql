-- Add columns required for Stripe Checkout payment tracking.
-- - `enrollmentId` links a Payment row back to the Enrollment it funds.
--   Unique because at most one Payment record funds a given enrollment.
-- - `stripeSessionId` is the unique handle for the Checkout session and is
--   used both for retrieval from Stripe and for idempotent upserts.
-- - `stripeEventId` is the per-event idempotency key. When Stripe retries
--   a webhook delivery we skip the second handler invocation.
-- - `failureReason` records the most recent error so admins can debug
--   failed payments from the dashboard without scraping logs.

ALTER TABLE "payment" ADD COLUMN "enrollmentId" TEXT;
ALTER TABLE "payment" ADD COLUMN "stripeSessionId" TEXT;
ALTER TABLE "payment" ADD COLUMN "stripeEventId" TEXT;
ALTER TABLE "payment" ADD COLUMN "failureReason" TEXT;

CREATE UNIQUE INDEX "payment_enrollmentId_key" ON "payment"("enrollmentId");
CREATE UNIQUE INDEX "payment_stripeSessionId_key" ON "payment"("stripeSessionId");
CREATE UNIQUE INDEX "payment_stripeEventId_key" ON "payment"("stripeEventId");
CREATE INDEX "payment_stripeSessionId_idx" ON "payment"("stripeSessionId");

ALTER TABLE "payment" ADD CONSTRAINT "payment_enrollmentId_fkey"
  FOREIGN KEY ("enrollmentId") REFERENCES "enrollment"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "payment" ADD CONSTRAINT "payment_stripePaymentId_key"
  UNIQUE ("stripePaymentId");
