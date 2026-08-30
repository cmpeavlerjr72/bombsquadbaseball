"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { startPaymentLinkOrder } from "@/lib/store";

/**
 * §17 Store — buy one product through its Stripe Payment Link.
 *
 * Records a pending order (so staff can see who ordered what), then sends the
 * buyer to the Payment Link the admin pasted in /admin/store. Price and
 * charging happen entirely on Stripe's side — no API keys in this codebase.
 */
export async function buyProduct(formData: FormData) {
  const profile = await requireProfile();

  const productId = String(formData.get("product_id") ?? "");
  const variantId = String(formData.get("variant_id") ?? "") || null;
  const quantity = Number.parseInt(String(formData.get("qty") ?? "1"), 10);

  if (!productId) {
    redirect(`/store?error=${encodeURIComponent("Choose an item to buy.")}`);
  }

  let url: string;
  try {
    url = await startPaymentLinkOrder({
      productId,
      variantId,
      quantity: Number.isFinite(quantity) ? quantity : 1,
      profileId: profile.id,
      email: profile.email,
    });
  } catch (error) {
    redirect(
      `/store?error=${encodeURIComponent(
        error instanceof Error ? error.message : "Could not start your order.",
      )}`,
    );
  }

  redirect(url);
}
