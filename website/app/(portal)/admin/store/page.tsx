import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { addProduct, editProduct, setOrder } from "@/app/(portal)/admin/store/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  DataTable,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, FormSelect, FormTextarea } from "@/components/ui/FormField";
import { requirePermission } from "@/lib/auth";
import {
  STORE_CATEGORIES,
  listAllOrders,
  listProducts,
  type ProductWithVariants,
} from "@/lib/store";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Store" };

/**
 * §17 Store management — catalog and order fulfilment.
 *
 * Payment runs on Stripe PAYMENT LINKS the client creates in their own Stripe
 * dashboard and pastes here (no API keys in this app). Each order carries its
 * id to Stripe as `client_reference_id`, so a payment in the dashboard can be
 * matched back to the order below and marked paid by hand.
 */
export default async function AdminStorePage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string; error?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("store.manage");

  const [products, orders] = await Promise.all([
    listProducts({ activeOnly: false }),
    listAllOrders(),
  ]);

  return (
    <>
      <PageHeader
        title="Team store"
        description="Apparel, hats, jerseys, bags, and gift cards. Buyers pay through the Stripe Payment Link on each product."
        actions={
          <Button href="/store" variant="ghost" size="sm">
            View storefront
          </Button>
        }
      />

      {params.created && (
        <Alert tone="success" className="mb-6">
          Product added. Use Edit on the product card to change sizes, the price,
          or its payment link later.
        </Alert>
      )}
      {params.updated && (
        <Alert tone="success" className="mb-6">
          Product updated.
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-bold text-ink">Catalog</h2>
          {products.length === 0 ? (
            <EmptyState
              title="No products yet"
              description="Add your first item and it appears in the store immediately."
            />
          ) : (
            <ul className="space-y-3">
              {products.map((product) => (
                <li key={product.id}>
                  <Card>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-ink">{product.name}</p>
                          <Badge tone="neutral">{product.category}</Badge>
                          {!product.active && <Badge tone="warning">Hidden</Badge>}
                          {!product.payment_link_url && (
                            <Badge tone="warning">No payment link</Badge>
                          )}
                        </div>
                        {product.description && (
                          <p className="mt-1 text-sm text-muted">{product.description}</p>
                        )}
                        <p className="mt-1 text-sm font-semibold text-ink">
                          {formatMoney(product.price_cents)}
                          {product.variants.length > 0 &&
                            ` · ${product.variants.length} option${
                              product.variants.length === 1 ? "" : "s"
                            }`}
                        </p>
                      </div>
                    </div>
                    <ProductEditor product={product} />
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Add a product</h2>
          <form action={addProduct} className="space-y-4">
            <FormField label="Name" name="name" required placeholder="Team hoodie" />
            <FormSelect label="Category" name="category" defaultValue="apparel">
              {STORE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category.replace("-", " ")}
                </option>
              ))}
            </FormSelect>
            <FormField label="Price" name="price" required placeholder="45.00" />
            <FormField
              label="Stripe payment link"
              name="payment_link_url"
              placeholder="https://buy.stripe.com/…"
              hint="Create a Payment Link for this item in your Stripe dashboard and paste it here — you can change it out anytime. Tip: add a 'Size' custom field on the link if the item comes in sizes."
            />
            <FormTextarea label="Description" name="description" rows={2} />
            <FormField
              label="Image URL"
              name="image_url"
              placeholder="/brand/jersey-front-back.png"
              hint="Optional. The uniform and hat artwork is already available at /brand/jersey-front-back.png and /brand/hat.png."
            />
            <FormField
              label="Sizes"
              name="variants"
              placeholder="YS, YM, YL, S, M, L, XL"
              hint="Comma separated. Leave blank for a single-size item."
            />
            <Button type="submit" className="w-full">
              Add product
            </Button>
          </form>
        </Card>
      </div>

      <h2 className="mb-1 mt-8 text-lg font-bold text-ink">Orders</h2>
      <p className="mb-3 text-sm text-muted">
        Buyers pay through your Stripe Payment Link, so payments land in your Stripe
        dashboard — match the payment&apos;s reference (client_reference_id) to the
        order ID here, then mark it paid.
      </p>
      {orders.length === 0 ? (
        <p className="text-sm text-muted">No orders yet.</p>
      ) : (
        <DataTable>
          <TableHead columns={["Date", "Order ID", "Items", "Total", "Status", ""]} />
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell className="whitespace-nowrap text-muted">
                  {formatDate(order.created_at, "short")}
                </TableCell>
                <TableCell className="font-mono text-xs text-muted">
                  {order.id.slice(0, 8)}…
                </TableCell>
                <TableCell className="text-muted">
                  {order.items
                    .map(
                      (item) =>
                        `${item.quantity}× ${item.name}${
                          item.variant_name ? ` (${item.variant_name})` : ""
                        }`,
                    )
                    .join(", ")}
                </TableCell>
                <TableCell className="font-semibold text-ink">
                  {formatMoney(order.total_cents)}
                </TableCell>
                <TableCell>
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
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-3">
                    {order.status === "pending" && (
                      <>
                        <OrderStatusButton
                          orderId={order.id}
                          status="paid"
                          label="Mark paid"
                        />
                        <OrderStatusButton
                          orderId={order.id}
                          status="cancelled"
                          label="Cancel"
                          tone="muted"
                        />
                      </>
                    )}
                    {order.status === "paid" && (
                      <OrderStatusButton
                        orderId={order.id}
                        status="fulfilled"
                        label="Mark fulfilled"
                      />
                    )}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTable>
      )}
    </>
  );
}

function OrderStatusButton({
  orderId,
  status,
  label,
  tone = "primary",
}: {
  orderId: string;
  status: string;
  label: string;
  tone?: "primary" | "muted";
}) {
  return (
    <form action={setOrder} className="inline">
      <input type="hidden" name="order_id" value={orderId} />
      <input type="hidden" name="status" value={status} />
      <button
        type="submit"
        className={`text-xs font-semibold hover:underline ${
          tone === "muted" ? "text-muted" : "text-primary"
        }`}
      >
        {label}
      </button>
    </form>
  );
}

/**
 * Inline edit form, one per catalog card. This is where the client swaps a
 * product's Stripe Payment Link in and out. Field ids are namespaced by
 * product id (the shared FormField primitive can't be — it sets id = name,
 * which would collide across cards).
 */
function ProductEditor({ product }: { product: ProductWithVariants }) {
  const sizes = product.variants.map((variant) => variant.name).join(", ");
  const fieldId = (field: string) => `edit-${field}-${product.id}`;

  const labelClasses = "block text-sm font-semibold text-ink";
  const fieldClasses =
    "mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary";

  return (
    <details className="mt-3 border-t border-border pt-3">
      <summary className="cursor-pointer text-sm font-semibold text-primary">
        Edit
      </summary>
      <form action={editProduct} className="mt-3 space-y-3">
        <input type="hidden" name="product_id" value={product.id} />
        <input type="hidden" name="variants_before" value={sizes} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={fieldId("name")} className={labelClasses}>
              Name
            </label>
            <input
              id={fieldId("name")}
              name="name"
              required
              defaultValue={product.name}
              className={fieldClasses}
            />
          </div>
          <div>
            <label htmlFor={fieldId("category")} className={labelClasses}>
              Category
            </label>
            <select
              id={fieldId("category")}
              name="category"
              defaultValue={product.category}
              className={fieldClasses}
            >
              {STORE_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category.replace("-", " ")}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor={fieldId("price")} className={labelClasses}>
              Price
            </label>
            <input
              id={fieldId("price")}
              name="price"
              required
              defaultValue={(product.price_cents / 100).toFixed(2)}
              className={fieldClasses}
            />
          </div>
          <div>
            <label htmlFor={fieldId("variants")} className={labelClasses}>
              Sizes
            </label>
            <input
              id={fieldId("variants")}
              name="variants"
              defaultValue={sizes}
              placeholder="YS, YM, YL, S, M, L, XL"
              className={fieldClasses}
            />
          </div>
        </div>

        <div>
          <label htmlFor={fieldId("payment_link_url")} className={labelClasses}>
            Stripe payment link
          </label>
          <input
            id={fieldId("payment_link_url")}
            name="payment_link_url"
            defaultValue={product.payment_link_url ?? ""}
            placeholder="https://buy.stripe.com/…"
            className={fieldClasses}
          />
          <p className="mt-1 text-xs text-muted">
            Swap in a new Payment Link from your Stripe dashboard anytime — the
            storefront uses it immediately.
          </p>
        </div>

        <div>
          <label htmlFor={fieldId("description")} className={labelClasses}>
            Description
          </label>
          <textarea
            id={fieldId("description")}
            name="description"
            rows={2}
            defaultValue={product.description ?? ""}
            className={fieldClasses}
          />
        </div>

        <div>
          <label htmlFor={fieldId("image_url")} className={labelClasses}>
            Image URL
          </label>
          <input
            id={fieldId("image_url")}
            name="image_url"
            defaultValue={product.image_url ?? ""}
            className={fieldClasses}
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <label
            htmlFor={fieldId("active")}
            className="flex items-center gap-2 text-sm text-ink"
          >
            <input
              id={fieldId("active")}
              name="active"
              type="checkbox"
              defaultChecked={product.active}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
            Visible in the store
          </label>
          <Button type="submit" size="sm">
            Save changes
          </Button>
        </div>
      </form>
    </details>
  );
}
