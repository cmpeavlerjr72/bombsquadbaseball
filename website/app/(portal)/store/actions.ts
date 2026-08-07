"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { checkoutCart, type CartLine } from "@/lib/store";
import { isStripeConfigured } from "@/lib/env";

/**
 * §17 Store checkout.
 *
 * The form posts a quantity per variant; prices are looked up server-side in
 * `checkoutCart`, never taken from the request, so a tampered form cannot
 * change what something costs.
 */
export async function checkout(formData: FormData) {
  const profile = await requireProfile();

  if (!isStripeConfigured()) {
    redirect(
      `/store?error=${encodeURIComponent(
        "Online payment is not configured yet. Contact the organization to order.",
      )}`,
    );
  }

  const lines: CartLine[] = [];

  // Fields are named `qty:<productId>:<variantId|->`.
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("qty:")) continue;
    const quantity = Number.parseInt(String(value), 10);
    if (!Number.isFinite(quantity) || quantity <= 0) continue;

    const [, productId, variantId] = key.split(":");
    lines.push({
      productId,
      variantId: variantId && variantId !== "-" ? variantId : null,
      quantity,
    });
  }

  if (lines.length === 0) {
    redirect(`/store?error=${encodeURIComponent("Choose a quantity for at least one item.")}`);
  }

  let url: string;
  try {
    url = await checkoutCart(lines, profile.id, profile.email);
  } catch (error) {
    redirect(
      `/store?error=${encodeURIComponent(
        error instanceof Error ? error.message : "Could not start checkout.",
      )}`,
    );
  }

  redirect(url);
}
