import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { buyProduct } from "@/app/(portal)/store/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireProfile } from "@/lib/auth";
import { listMyOrders, listProducts } from "@/lib/store";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Team store" };

/**
 * §17 Online Store — apparel, hats, jerseys, bat bags, merchandise, gift cards.
 *
 * Each product checks out on its own through the Stripe Payment Link the
 * organization pasted in /admin/store, so there is no shared cart: pick a
 * size and quantity on the item and buy it. Sizes beyond the dropdown here
 * (colours etc.) can live as custom fields on the Payment Link itself.
 */
export default async function StorePage({
  searchParams,
}: {
  searchParams: Promise<{ ordered?: string; canceled?: string; error?: string }>;
}) {
  const flags = await searchParams;
  await requireProfile();

  const [products, orders] = await Promise.all([
    listProducts({ activeOnly: true }),
    listMyOrders(),
  ]);

  return (
    <>
      <PageHeader
        title="Team store"
        description="Official Bomb Squad gear. Orders are collected and distributed at practice."
      />

      {flags.ordered && (
        <Alert tone="success" className="mb-6">
          Thanks for your order — your payment went through on Stripe. It will show
          below as confirmed once staff check it in.
        </Alert>
      )}
      {flags.canceled && (
        <Alert tone="info" className="mb-6">
          Checkout cancelled. Nothing was charged.
        </Alert>
      )}
      {flags.error && (
        <Alert tone="error" className="mb-6">
          {flags.error}
        </Alert>
      )}

      {products.length === 0 ? (
        <EmptyState
          title="The store is empty"
          description="Team gear will appear here once the organization adds it."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <Card key={product.id}>
              {/* Product art is optional; the card reads fine without it, so
                  the block is skipped entirely rather than showing a
                  placeholder box. Images come from arbitrary URLs set by an
                  admin, so a plain <img> avoids maintaining an allowlist. */}
              {product.image_url && (
                <div className="mb-3 -mx-2 -mt-2 flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg bg-surface-alt">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.image_url}
                    alt={product.name}
                    loading="lazy"
                    className="h-full w-full object-contain p-2"
                  />
                </div>
              )}

              <div className="flex items-start justify-between gap-2">
                <h2 className="font-bold text-ink">{product.name}</h2>
                {product.is_gift_card && <Badge tone="primary">Gift card</Badge>}
              </div>

              {product.description && (
                <p className="mt-1 text-sm text-muted">{product.description}</p>
              )}

              <p className="mt-2 text-lg font-extrabold text-ink">
                {formatMoney(product.price_cents)}
              </p>

              {product.payment_link_url ? (
                <form action={buyProduct} className="mt-4 space-y-3">
                  <input type="hidden" name="product_id" value={product.id} />

                  {product.variants.length > 0 && (
                    <div>
                      <label
                        htmlFor={`variant-${product.id}`}
                        className="block text-sm font-semibold text-ink"
                      >
                        Size
                      </label>
                      <select
                        id={`variant-${product.id}`}
                        name="variant_id"
                        className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
                      >
                        {product.variants.map((variant) => {
                          const soldOut = variant.stock !== null && variant.stock <= 0;
                          const priceNote =
                            variant.price_cents && variant.price_cents !== product.price_cents
                              ? ` — ${formatMoney(variant.price_cents)}`
                              : "";
                          return (
                            <option key={variant.id} value={variant.id} disabled={soldOut}>
                              {variant.name}
                              {priceNote}
                              {soldOut ? " (sold out)" : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  )}

                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <label
                        htmlFor={`qty-${product.id}`}
                        className="block text-sm font-semibold text-ink"
                      >
                        Quantity
                      </label>
                      <input
                        id={`qty-${product.id}`}
                        name="qty"
                        type="number"
                        min={1}
                        max={20}
                        defaultValue={1}
                        className="mt-1 w-20 rounded-md border border-border px-2 py-1.5 text-sm outline-none focus:border-primary"
                      />
                    </div>
                    <Button type="submit">Buy</Button>
                  </div>
                </form>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  Not available for online purchase yet.
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      {orders.length > 0 && (
        <Card className="mt-8">
          <h2 className="mb-1 text-lg font-bold text-ink">Your orders</h2>
          <p className="mb-3 text-sm text-muted">
            Orders are confirmed by staff once your payment appears in Stripe.
          </p>
          <ul className="divide-y divide-border">
            {orders.map((order) => (
              <li key={order.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-muted">
                    {formatDate(order.created_at, "long")}
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge
                      tone={
                        order.status === "fulfilled"
                          ? "success"
                          : order.status === "paid"
                            ? "info"
                            : order.status === "cancelled"
                              ? "danger"
                              : "neutral"
                      }
                    >
                      {order.status === "pending"
                        ? "awaiting payment confirmation"
                        : order.status}
                    </Badge>
                    <span className="font-semibold text-ink">
                      {formatMoney(order.total_cents)}
                    </span>
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {order.items
                    .map(
                      (item) =>
                        `${item.quantity}× ${item.name}${
                          item.variant_name ? ` (${item.variant_name})` : ""
                        }`,
                    )
                    .join(", ")}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
