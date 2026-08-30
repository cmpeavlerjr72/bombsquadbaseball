import "server-only";

import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/format";
import type { Order, OrderItem, StoreProduct, StoreVariant } from "@/lib/types";

/**
 * ONLINE STORE — requirements §17 (team apparel, hats, jerseys, bat bags,
 * merchandise, gift cards).
 *
 * Payment runs through Stripe PAYMENT LINKS, not the Stripe API: the
 * organization creates a link per product in their own Stripe dashboard and
 * pastes it into /admin/store (they never share API keys with us). Buying
 * records a `pending` order here, then sends the buyer to the link; staff
 * match the payment in Stripe (by the order id we pass as
 * `client_reference_id`) and mark the order paid in /admin/store.
 */

export type ProductWithVariants = StoreProduct & { variants: StoreVariant[] };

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
 * Record a pending order for one product and hand back the product's Stripe
 * Payment Link to redirect to. The order id rides along as
 * `client_reference_id`, which Stripe shows on the payment in the dashboard —
 * that's how staff match a payment to the order here before marking it paid.
 *
 * The recorded price is a snapshot for staff reference; what the buyer is
 * actually charged is whatever the Payment Link says in Stripe.
 */
export async function startPaymentLinkOrder(input: {
  productId: string;
  variantId: string | null;
  quantity: number;
  profileId: string;
  email?: string;
}): Promise<string> {
  const supabase = await createClient();

  const product = await getProduct(input.productId);
  if (!product || !product.active) throw new Error("That item is no longer available.");
  if (!product.payment_link_url) {
    throw new Error("That item is not available for online purchase yet.");
  }

  const variant = input.variantId
    ? (product.variants.find((v) => v.id === input.variantId) ?? null)
    : null;
  if (input.variantId && !variant) throw new Error("That size is no longer available.");
  if (variant && variant.stock !== null && variant.stock <= 0) {
    throw new Error("That size is sold out.");
  }

  const quantity = Math.max(1, Math.min(20, Math.trunc(input.quantity) || 1));
  const unitPrice = variant?.price_cents ?? product.price_cents;
  const subtotal = unitPrice * quantity;

  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      profile_id: input.profileId,
      status: "pending",
      subtotal_cents: subtotal,
      total_cents: subtotal,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create order: ${error.message}`);

  const { error: itemError } = await supabase.from("order_items").insert({
    order_id: order.id,
    product_id: product.id,
    variant_id: variant?.id ?? null,
    name: product.name,
    variant_name: variant?.name ?? null,
    quantity,
    unit_price_cents: unitPrice,
  });

  if (itemError) throw new Error(`Failed to save order: ${itemError.message}`);

  let url: URL;
  try {
    url = new URL(product.payment_link_url);
  } catch {
    throw new Error("This item's payment link is invalid — please tell the organization.");
  }
  url.searchParams.set("client_reference_id", order.id);
  if (input.email) url.searchParams.set("prefilled_email", input.email);
  return url.toString();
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
  payment_link_url?: string | null;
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
