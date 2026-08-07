import "server-only";

import Stripe from "stripe";
import { serverEnv, isStripeConfigured } from "@/lib/env";

/**
 * STRIPE — requirements §15.
 *
 * Hosted Checkout plus a webhook, deliberately: card details never touch this
 * application, which keeps PCI scope minimal for a youth sports org.
 *
 * The client already processes payments on Stripe, so the same account is
 * reused. Build against test keys; swap to live keys at launch.
 */

let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (!isStripeConfigured()) {
    throw new Error(
      "Stripe is not configured. Set STRIPE_SECRET_KEY in .env.local " +
        "(test keys are fine) before using payments.",
    );
  }
  if (!client) {
    client = new Stripe(serverEnv().stripeSecretKey, {
      // Pinning the version means a Stripe API update cannot silently change
      // the shape of a webhook payload under us. This must match the version
      // the installed SDK types against — bump both together.
      apiVersion: "2026-07-29.dahlia",
      appInfo: { name: "Bomb Squad Baseball", version: "1.0.0" },
    });
  }
  return client;
}

export { isStripeConfigured };

/** A single line on a Checkout session. Amounts stay in cents throughout. */
export type CheckoutLine = {
  name: string;
  description?: string;
  amountCents: number;
  quantity: number;
};

export async function createCheckoutSession(input: {
  lines: CheckoutLine[];
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string;
  /** Copied onto the session so the webhook knows what was bought. */
  metadata: Record<string, string>;
}): Promise<{ url: string | null; id: string }> {
  const stripe = getStripe();

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    line_items: input.lines.map((line) => ({
      quantity: line.quantity,
      price_data: {
        currency: "usd",
        unit_amount: line.amountCents,
        product_data: {
          name: line.name,
          ...(line.description ? { description: line.description } : {}),
        },
      },
    })),
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    customer_email: input.customerEmail,
    metadata: input.metadata,
    // §15 Automatic receipts — Stripe emails these on our behalf.
    payment_intent_data: { metadata: input.metadata },
  });

  return { url: session.url, id: session.id };
}

/**
 * Verify a webhook signature. Without this check anyone who finds the endpoint
 * could mark charges paid, so it is not optional.
 */
export function constructWebhookEvent(payload: string, signature: string): Stripe.Event {
  const { stripeWebhookSecret } = serverEnv();
  if (!stripeWebhookSecret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not set — cannot verify webhook.");
  }
  return getStripe().webhooks.constructEvent(payload, signature, stripeWebhookSecret);
}
