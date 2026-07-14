import "dotenv/config";
import Stripe from "stripe";

export const stripe = new Stripe(process.env["STRIPE_SECRET_KEY"]!);

export type { Stripe };

export async function connect(logger?: {
  info(msg: string): void;
  error(msg: string): void;
}) {
  const log = logger ?? console;
  try {
    await stripe.customers.list({ limit: 1 });
    log.info("Stripe connected successfully");
  } catch (err) {
    const name = (err as { type?: string }).type ?? "Error";
    log.error(`Failed to connect to Stripe (${name})`);
    throw err;
  }
}
