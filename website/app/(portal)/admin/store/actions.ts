"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import {
  createProduct,
  setOrderStatus,
  setVariants,
  updateProduct,
} from "@/lib/store";
import { parseMoneyToCents } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

/** Trim a pasted Payment Link; reject anything that isn't an https URL. */
function readPaymentLink(formData: FormData): string | null | "invalid" {
  const raw = String(formData.get("payment_link_url") ?? "").trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return "invalid";
    return url.toString();
  } catch {
    return "invalid";
  }
}

/** §17 Add a product, with optional comma-separated size options. */
export async function addProduct(formData: FormData) {
  await requirePermission("store.manage");

  const name = String(formData.get("name") ?? "").trim();
  const priceCents = parseMoneyToCents(String(formData.get("price") ?? ""));

  if (!name || priceCents <= 0) {
    redirect(
      `/admin/store?error=${encodeURIComponent("A name and a price above zero are required.")}`,
    );
  }

  const paymentLink = readPaymentLink(formData);
  if (paymentLink === "invalid") {
    redirect(
      `/admin/store?error=${encodeURIComponent(
        "The payment link doesn't look like a URL — paste the full https://buy.stripe.com/… link.",
      )}`,
    );
  }

  const category = String(formData.get("category") ?? "merchandise");

  const product = await createProduct({
    name,
    description: String(formData.get("description") ?? "").trim() || null,
    category,
    price_cents: priceCents,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    payment_link_url: paymentLink,
    is_gift_card: category === "gift-cards",
  });

  const variantNames = String(formData.get("variants") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (variantNames.length > 0) {
    await setVariants(
      product.id,
      variantNames.map((variantName) => ({ name: variantName })),
    );
  }

  revalidatePath("/admin/store");
  revalidatePath("/store");
  redirect("/admin/store?created=1");
}

/**
 * §17 Edit a product in place — this is where the client swaps Stripe Payment
 * Links in and out as they change items in their Stripe dashboard.
 */
export async function editProduct(formData: FormData) {
  await requirePermission("store.manage");

  const productId = String(formData.get("product_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const priceCents = parseMoneyToCents(String(formData.get("price") ?? ""));

  if (!productId || !name || priceCents <= 0) {
    redirect(
      `/admin/store?error=${encodeURIComponent("A name and a price above zero are required.")}`,
    );
  }

  const paymentLink = readPaymentLink(formData);
  if (paymentLink === "invalid") {
    redirect(
      `/admin/store?error=${encodeURIComponent(
        "The payment link doesn't look like a URL — paste the full https://buy.stripe.com/… link.",
      )}`,
    );
  }

  const category = String(formData.get("category") ?? "merchandise");

  await updateProduct(productId, {
    name,
    description: String(formData.get("description") ?? "").trim() || null,
    category,
    price_cents: priceCents,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
    payment_link_url: paymentLink,
    is_gift_card: category === "gift-cards",
    active: formData.get("active") === "on",
  });

  // Only rebuild the size list when it actually changed — replacing variants
  // resets their ids (safe for past orders, which snapshot the size name, but
  // pointless churn otherwise).
  const sizesNow = String(formData.get("variants") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const sizesBefore = String(formData.get("variants_before") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (sizesNow.join("|") !== sizesBefore.join("|")) {
    await setVariants(
      productId,
      sizesNow.map((variantName) => ({ name: variantName })),
    );
  }

  revalidatePath("/admin/store");
  revalidatePath("/store");
  redirect("/admin/store?updated=1");
}

const ORDER_STATUSES: OrderStatus[] = ["pending", "paid", "fulfilled", "cancelled"];

export async function setOrder(formData: FormData) {
  await requirePermission("store.manage");
  const orderId = String(formData.get("order_id") ?? "");
  const status = String(formData.get("status") ?? "") as OrderStatus;

  if (orderId && ORDER_STATUSES.includes(status)) await setOrderStatus(orderId, status);

  revalidatePath("/admin/store");
  revalidatePath("/store");
}
