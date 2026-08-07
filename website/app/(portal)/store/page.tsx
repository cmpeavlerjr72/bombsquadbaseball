import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { checkout } from "@/app/(portal)/store/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireProfile } from "@/lib/auth";
import { listMyOrders, listProducts } from "@/lib/store";
import { isStripeConfigured } from "@/lib/env";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Team store" };

/** §17 Online Store — apparel, hats, jerseys, bat bags, merchandise, gift cards. */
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
          Order placed — thank you. You will get an email receipt from Stripe.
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
        <form action={checkout}>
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

                <div className="mt-4 space-y-2">
                  {product.variants.length === 0 ? (
                    <QuantityField
                      id={`qty:${product.id}:-`}
                      label="Quantity"
                    />
                  ) : (
                    product.variants.map((variant) => (
                      <QuantityField
                        key={variant.id}
                        id={`qty:${product.id}:${variant.id}`}
                        label={variant.name}
                        note={
                          variant.price_cents && variant.price_cents !== product.price_cents
                            ? formatMoney(variant.price_cents)
                            : undefined
                        }
                        soldOut={variant.stock !== null && variant.stock <= 0}
                      />
                    ))
                  )}
                </div>
              </Card>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              Set a quantity on anything you want, then check out once.
            </p>
            <Button type="submit" disabled={!isStripeConfigured()}>
              Checkout
            </Button>
          </div>

          {!isStripeConfigured() && (
            <Alert tone="warning" className="mt-3">
              Online payment is not switched on yet. Add your Stripe keys to enable
              checkout.
            </Alert>
          )}
        </form>
      )}

      {orders.length > 0 && (
        <Card className="mt-8">
          <h2 className="mb-3 text-lg font-bold text-ink">Your orders</h2>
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
                      {order.status}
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

function QuantityField({
  id,
  label,
  note,
  soldOut,
}: {
  id: string;
  label: string;
  note?: string;
  soldOut?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={id} className="text-sm text-ink">
        {label}
        {note && <span className="ml-1 text-xs text-muted">{note}</span>}
        {soldOut && <span className="ml-1 text-xs text-primary">Sold out</span>}
      </label>
      <input
        id={id}
        name={id}
        type="number"
        min={0}
        max={20}
        defaultValue={0}
        disabled={soldOut}
        className="w-16 rounded-md border border-border px-2 py-1.5 text-sm outline-none focus:border-primary disabled:opacity-40"
      />
    </div>
  );
}
