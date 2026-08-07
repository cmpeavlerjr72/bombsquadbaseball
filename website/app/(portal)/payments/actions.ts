"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { checkoutCharges } from "@/lib/payments";
import { isStripeConfigured } from "@/lib/env";

/** §15 Send the selected outstanding charges to Stripe Checkout. */
export async function payCharges(formData: FormData) {
  const profile = await requireProfile();

  if (!isStripeConfigured()) {
    redirect(
      `/payments?error=${encodeURIComponent(
        "Online payment is not configured yet. Contact the organization to pay another way.",
      )}`,
    );
  }

  const chargeIds = formData.getAll("charge_ids").map(String).filter(Boolean);
  if (chargeIds.length === 0) {
    redirect(`/payments?error=${encodeURIComponent("Select at least one item to pay.")}`);
  }

  let url: string;
  try {
    url = await checkoutCharges(chargeIds, profile.id, profile.email);
  } catch (error) {
    redirect(
      `/payments?error=${encodeURIComponent(
        error instanceof Error ? error.message : "Could not start checkout.",
      )}`,
    );
  }

  redirect(url);
}
