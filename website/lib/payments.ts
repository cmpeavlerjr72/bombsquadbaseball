import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createCheckoutSession } from "@/lib/stripe";
import { publicEnv } from "@/lib/env";
import { formatMoney } from "@/lib/format";
import type { Charge, ChargeStatus, ChargeType, Payment } from "@/lib/types";

/**
 * PAYMENTS — requirements §15.
 *
 * Two record types, kept separate on purpose:
 *   charges  — money owed (registration fee, monthly dues, uniform, …)
 *   payments — money received, linked back to a charge or an order
 *
 * That split is what makes "outstanding balances" and payment history real
 * rather than derived guesses, and it survives partial and refunded payments.
 *
 * Charges are only ever marked paid by the Stripe webhook, never by the
 * browser returning to a success URL — a user closing the tab at the wrong
 * moment must not lose a payment, and a user crafting a request must not be
 * able to zero their balance.
 */

export type ChargeWithContext = Charge & {
  player_name: string | null;
  paid_cents: number;
};

export async function listMyCharges(): Promise<ChargeWithContext[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  return listChargesFor(user.id);
}

export async function listChargesFor(profileId: string): Promise<ChargeWithContext[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("charges")
    .select("*, players ( first_name, last_name ), payments ( amount_cents )")
    .eq("profile_id", profileId)
    .order("due_date", { nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) throw new Error(`Failed to load charges: ${error.message}`);

  type Row = Charge & {
    players: { first_name: string; last_name: string } | null;
    payments: { amount_cents: number }[];
  };

  return ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { players, payments, ...charge } = row;
    return {
      ...charge,
      player_name: players ? `${players.first_name} ${players.last_name}` : null,
      paid_cents: payments.reduce((sum, p) => sum + p.amount_cents, 0),
    };
  });
}

/** Every unpaid charge in the organization — the admin payments screen. */
export async function listAllCharges(
  options: { status?: ChargeStatus } = {},
): Promise<ChargeWithContext[]> {
  const supabase = await createClient();

  let query = supabase
    .from("charges")
    .select("*, players ( first_name, last_name ), payments ( amount_cents )")
    .order("created_at", { ascending: false })
    .limit(500);

  if (options.status) query = query.eq("status", options.status);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load charges: ${error.message}`);

  type Row = Charge & {
    players: { first_name: string; last_name: string } | null;
    payments: { amount_cents: number }[];
  };

  return ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { players, payments, ...charge } = row;
    return {
      ...charge,
      player_name: players ? `${players.first_name} ${players.last_name}` : null,
      paid_cents: payments.reduce((sum, p) => sum + p.amount_cents, 0),
    };
  });
}

export function outstandingTotal(charges: ChargeWithContext[]): number {
  return charges
    .filter((c) => c.status === "unpaid")
    .reduce((sum, c) => sum + (c.amount_cents - c.paid_cents), 0);
}

export async function listMyPayments(): Promise<Payment[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("payments")
    .select("*")
    .eq("profile_id", user.id)
    .order("paid_at", { ascending: false });

  return data ?? [];
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createCharge(input: {
  profile_id: string;
  player_id?: string | null;
  type: ChargeType;
  description: string;
  amount_cents: number;
  due_date?: string | null;
}): Promise<Charge> {
  const supabase = await createClient();

  const { data, error } = await supabase.from("charges").insert(input).select().single();
  if (error) throw new Error(`Failed to create charge: ${error.message}`);
  return data;
}

/** Bill the same amount to many families at once — season dues, for example. */
export async function createBulkCharges(input: {
  profileIds: string[];
  type: ChargeType;
  description: string;
  amount_cents: number;
  due_date?: string | null;
}): Promise<number> {
  if (input.profileIds.length === 0) return 0;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("charges")
    .insert(
      input.profileIds.map((profile_id) => ({
        profile_id,
        type: input.type,
        description: input.description,
        amount_cents: input.amount_cents,
        due_date: input.due_date ?? null,
      })),
    )
    .select("id");

  if (error) throw new Error(`Failed to create charges: ${error.message}`);
  return data?.length ?? 0;
}

export async function voidCharge(chargeId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("charges")
    .update({ status: "void" })
    .eq("id", chargeId);
  if (error) throw new Error(`Failed to void charge: ${error.message}`);
}

/** Record a payment taken outside Stripe (cash or check at the field). */
export async function recordManualPayment(input: {
  chargeId: string;
  profileId: string;
  amountCents: number;
}): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from("payments").insert({
    charge_id: input.chargeId,
    profile_id: input.profileId,
    amount_cents: input.amountCents,
  });

  if (error) throw new Error(`Failed to record payment: ${error.message}`);

  await supabase.from("charges").update({ status: "paid" }).eq("id", input.chargeId);
}

/** Start Stripe Checkout for one or more outstanding charges. */
export async function checkoutCharges(
  chargeIds: string[],
  profileId: string,
  email?: string,
): Promise<string> {
  const supabase = await createClient();

  const { data: charges, error } = await supabase
    .from("charges")
    .select("*")
    .in("id", chargeIds)
    .eq("status", "unpaid");

  if (error) throw new Error(`Failed to load charges: ${error.message}`);
  if (!charges?.length) throw new Error("Those charges are already paid or unavailable.");

  const session = await createCheckoutSession({
    lines: charges.map((charge) => ({
      name: charge.description,
      amountCents: charge.amount_cents,
      quantity: 1,
    })),
    successUrl: `${publicEnv.siteUrl}/payments?paid=1`,
    cancelUrl: `${publicEnv.siteUrl}/payments?canceled=1`,
    customerEmail: email,
    metadata: {
      kind: "charges",
      profile_id: profileId,
      charge_ids: charges.map((c) => c.id).join(","),
    },
  });

  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return session.url;
}

/**
 * Apply a completed Stripe Checkout session. Called only by the webhook, with
 * the service-role client, after the signature has been verified.
 *
 * Idempotent: `payments.stripe_checkout_session_id` is unique, so Stripe's
 * at-least-once delivery cannot double-credit an account.
 */
export async function applyCheckoutSession(input: {
  sessionId: string;
  paymentIntentId: string | null;
  profileId: string;
  amountTotalCents: number;
  metadata: Record<string, string>;
  receiptUrl?: string | null;
}): Promise<void> {
  const supabase = createAdminClient();

  const { data: existing } = await supabase
    .from("payments")
    .select("id")
    .eq("stripe_checkout_session_id", input.sessionId)
    .maybeSingle();

  if (existing) return;

  const kind = input.metadata.kind;

  if (kind === "charges") {
    const chargeIds = (input.metadata.charge_ids ?? "").split(",").filter(Boolean);
    const { data: charges } = await supabase
      .from("charges")
      .select("*")
      .in("id", chargeIds);

    for (const charge of charges ?? []) {
      await supabase.from("payments").insert({
        charge_id: charge.id,
        profile_id: input.profileId,
        amount_cents: charge.amount_cents,
        stripe_payment_intent_id: input.paymentIntentId,
        // Only the first row can carry the unique session id.
        stripe_checkout_session_id:
          charge.id === charges?.[0]?.id ? input.sessionId : null,
        receipt_url: input.receiptUrl ?? null,
      });
      await supabase.from("charges").update({ status: "paid" }).eq("id", charge.id);
    }
  } else if (kind === "order") {
    const orderId = input.metadata.order_id;
    await supabase.from("payments").insert({
      order_id: orderId,
      profile_id: input.profileId,
      amount_cents: input.amountTotalCents,
      stripe_payment_intent_id: input.paymentIntentId,
      stripe_checkout_session_id: input.sessionId,
      receipt_url: input.receiptUrl ?? null,
    });
    await supabase
      .from("orders")
      .update({ status: "paid", stripe_checkout_session_id: input.sessionId })
      .eq("id", orderId);
  } else if (kind === "donation") {
    await supabase.from("payments").insert({
      profile_id: input.profileId,
      amount_cents: input.amountTotalCents,
      stripe_payment_intent_id: input.paymentIntentId,
      stripe_checkout_session_id: input.sessionId,
      receipt_url: input.receiptUrl ?? null,
    });
  }
}

/** One-line summary for dashboards: "3 unpaid · $450.00 outstanding". */
export function balanceSummary(charges: ChargeWithContext[]): string {
  const unpaid = charges.filter((c) => c.status === "unpaid");
  if (unpaid.length === 0) return "No outstanding balance";
  return `${unpaid.length} unpaid · ${formatMoney(outstandingTotal(charges))} outstanding`;
}
