import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createCheckoutSession } from "@/lib/stripe";
import { publicEnv } from "@/lib/env";
import { slugify } from "@/lib/format";
import type { Order, OrderItem, StoreProduct, StoreVariant } from "@/lib/types";

/**
 * ONLINE STORE — requirements §17 (team apparel, hats, jerseys, bat bags,
 * merchandise, gift cards).
 *
 * Deliberately simple: a catalog with per-size variants and a Stripe Checkout
 * handoff. The order is created as `pending` before Checkout and only becomes
 * `paid` when the webhook confirms, so an abandoned cart never looks like a
 * sale.
 */

export type ProductWithVariants = StoreProduct & { variants: StoreVariant[] };

export type CartLine = {
  productId: string;
  variantId: string | null;
  quantity: number;
};

export async function listProducts(
  options: { activeOnly?: boolean; category?: string } = {},
): Promise<ProductWithVariants[]> {
  const supabase = await createClient();

  let query = supabase
    .from("store_products")
    .select("*, store_variants ( * )")
    .order("category")
    .order("name");

  if (options.activeOnly !== false) query = query.eq("active", true);
  if (options.category) query = query.eq("category", options.category);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load products: ${error.message}`);

  type Row = StoreProduct & { store_variants: StoreVariant[] };

  return ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { store_variants, ...product } = row;
    return {
      ...product,
      variants: [...store_variants].sort((a, b) => a.display_order - b.display_order),
    };
  });
}

export async function getProduct(idOrSlug: string): Promise<ProductWithVariants | null> {
  const supabase = await createClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(idOrSlug);

  const { data } = await supabase
    .from("store_products")
    .select("*, store_variants ( * )")
    .eq(isUuid ? "id" : "slug", idOrSlug)
    .maybeSingle();

  if (!data) return null;
  const row = data as unknown as StoreProduct & { store_variants: StoreVariant[] };
  const { store_variants, ...product } = row;
  return {
    ...product,
    variants: [...store_variants].sort((a, b) => a.display_order - b.display_order),
  };
}

export async function listMyOrders(): Promise<(Order & { items: OrderItem[] })[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("orders")
    .select("*, order_items ( * )")
    .eq("profile_id", user.id)
    .order("created_at", { ascending: false });

  type Row = Order & { order_items: OrderItem[] };
  return ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { order_items, ...order } = row;
    return { ...order, items: order_items };
  });
}

export async function listAllOrders(): Promise<(Order & { items: OrderItem[] })[]> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("orders")
    .select("*, order_items ( * )")
    .order("created_at", { ascending: false })
    .limit(300);

  type Row = Order & { order_items: OrderItem[] };
  return ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { order_items, ...order } = row;
    return { ...order, items: order_items };
  });
}

/**
 * Turn a cart into a pending order and hand off to Stripe.
 * Prices are re-read from the database here — never trusted from the client,
 * or a crafted form post could buy a jersey for a penny.
 */
export async function checkoutCart(
  lines: CartLine[],
  profileId: string,
  email?: string,
): Promise<string> {
  if (lines.length === 0) throw new Error("Your cart is empty.");
  const supabase = await createClient();

  const products = await listProducts({ activeOnly: true });
  const byId = new Map(products.map((p) => [p.id, p]));

  const resolved = lines.flatMap((line) => {
    const product = byId.get(line.productId);
    if (!product) return [];
    const variant = line.variantId
      ? product.variants.find((v) => v.id === line.variantId)
      : null;
    const unitPrice = variant?.price_cents ?? product.price_cents;
    const quantity = Math.max(1, Math.min(99, line.quantity));

    return [
      {
        product,
        variant: variant ?? null,
        quantity,
        unitPrice,
      },
    ];
  });

  if (resolved.length === 0) throw new Error("Nothing in your cart is available.");

  const subtotal = resolved.reduce((sum, r) => sum + r.unitPrice * r.quantity, 0);

  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      profile_id: profileId,
      status: "pending",
      subtotal_cents: subtotal,
      total_cents: subtotal,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create order: ${error.message}`);

  const { error: itemError } = await supabase.from("order_items").insert(
    resolved.map((r) => ({
      order_id: order.id,
      product_id: r.product.id,
      variant_id: r.variant?.id ?? null,
      name: r.product.name,
      variant_name: r.variant?.name ?? null,
      quantity: r.quantity,
      unit_price_cents: r.unitPrice,
    })),
  );

  if (itemError) throw new Error(`Failed to save order: ${itemError.message}`);

  const session = await createCheckoutSession({
    lines: resolved.map((r) => ({
      name: r.variant ? `${r.product.name} (${r.variant.name})` : r.product.name,
      amountCents: r.unitPrice,
      quantity: r.quantity,
    })),
    successUrl: `${publicEnv.siteUrl}/store?ordered=1`,
    cancelUrl: `${publicEnv.siteUrl}/store?canceled=1`,
    customerEmail: email,
    metadata: { kind: "order", order_id: order.id, profile_id: profileId },
  });

  if (!session.url) throw new Error("Stripe did not return a checkout URL.");
  return session.url;
}

// ---------------------------------------------------------------------------
// Catalog management (admin)
// ---------------------------------------------------------------------------

export async function createProduct(input: {
  name: string;
  description?: string | null;
  category?: string;
  price_cents: number;
  image_url?: string | null;
  is_gift_card?: boolean;
}): Promise<StoreProduct> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("store_products")
    .insert({ ...input, slug: slugify(input.name) || "product" })
    .select()
    .single();

  if (error) throw new Error(`Failed to create product: ${error.message}`);
  return data;
}

export async function updateProduct(
  productId: string,
  input: Partial<StoreProduct>,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("store_products").update(input).eq("id", productId);
  if (error) throw new Error(`Failed to update product: ${error.message}`);
}

/** Replace a product's size/colour options in one go. */
export async function setVariants(
  productId: string,
  variants: { name: string; price_cents?: number | null; stock?: number | null }[],
): Promise<void> {
  const supabase = await createClient();

  await supabase.from("store_variants").delete().eq("product_id", productId);

  if (variants.length > 0) {
    const { error } = await supabase.from("store_variants").insert(
      variants.map((v, index) => ({
        product_id: productId,
        name: v.name,
        price_cents: v.price_cents ?? null,
        stock: v.stock ?? null,
        display_order: index,
      })),
    );
    if (error) throw new Error(`Failed to save variants: ${error.message}`);
  }
}

export async function setOrderStatus(
  orderId: string,
  status: Order["status"],
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
  if (error) throw new Error(`Failed to update order: ${error.message}`);
}

/** Categories used by the storefront filter. */
export const STORE_CATEGORIES = [
  "apparel",
  "hats",
  "jerseys",
  "bags",
  "merchandise",
  "gift-cards",
] as const;
