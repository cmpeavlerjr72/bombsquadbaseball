import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { constructWebhookEvent } from "@/lib/stripe";
import { applyCheckoutSession } from "@/lib/payments";
import { sendSystemMessage } from "@/lib/messages";
import { formatMoney } from "@/lib/format";

/**
 * §15 Stripe webhook — the only place a charge is ever marked paid.
 *
 * The browser returning to a success URL is not proof of payment: the tab can
 * be closed, the URL can be forged, and a card can fail after redirect. Stripe
 * calling us with a signed payload is proof, so that is what we act on.
 *
 * Local development:
 *   stripe listen --forward-to localhost:3000/api/stripe/webhook
 * and put the printed secret in STRIPE_WEBHOOK_SECRET.
 */
export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  // The raw body is required — parsing it first would break signature checking.
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = constructWebhookEvent(payload, signature);
  } catch (error) {
    console.error("[stripe] signature verification failed", error);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;

        // `payment_status` guards against completing an unpaid session, which
        // happens with delayed payment methods.
        if (session.payment_status !== "paid") break;

        const metadata = (session.metadata ?? {}) as Record<string, string>;
        const profileId = metadata.profile_id;
        if (!profileId) {
          console.warn("[stripe] session without profile_id", session.id);
          break;
        }

        await applyCheckoutSession({
          sessionId: session.id,
          paymentIntentId:
            typeof session.payment_intent === "string" ? session.payment_intent : null,
          profileId,
          amountTotalCents: session.amount_total ?? 0,
          metadata,
        });

        // §13 automatic message on payment.
        await sendSystemMessage({
          to: [profileId],
          subject: "Payment received",
          body: `Thank you — we received your payment of ${formatMoney(
            session.amount_total ?? 0,
          )}. Your balance has been updated.`,
          systemKind: "payment_received",
        });
        break;
      }

      case "charge.refunded": {
        // Recorded for the audit trail; balances are reconciled by an admin,
        // since a partial refund does not always mean the charge is void.
        console.info("[stripe] refund recorded", event.data.object.id);
        break;
      }

      default:
        break;
    }
  } catch (error) {
    // Return 500 so Stripe retries rather than dropping a real payment.
    console.error(`[stripe] failed handling ${event.type}`, error);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
