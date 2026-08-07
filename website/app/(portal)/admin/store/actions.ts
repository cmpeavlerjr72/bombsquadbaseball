"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createProduct, setOrderStatus, setVariants } from "@/lib/store";
import { parseMoneyToCents } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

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

  const category = String(formData.get("category") ?? "merchandise");

  const product = await createProduct({
    name,
    description: String(formData.get("description") ?? "").trim() || null,
    category,
    price_cents: priceCents,
    image_url: String(formData.get("image_url") ?? "").trim() || null,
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

export async function setOrder(formData: FormData) {
  await requirePermission("store.manage");
  const orderId = String(formData.get("order_id") ?? "");
  const status = String(formData.get("status") ?? "") as OrderStatus;

  if (orderId && status) await setOrderStatus(orderId, status);

  revalidatePath("/admin/store");
}
