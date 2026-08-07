import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { addProduct, setOrder } from "@/app/(portal)/admin/store/actions";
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
import { STORE_CATEGORIES, listAllOrders, listProducts } from "@/lib/store";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Store" };

/** §17 Store management — catalog and order fulfilment. */
export default async function AdminStorePage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; error?: string }>;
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
        description="Apparel, hats, jerseys, bags, and gift cards. Orders are paid through Stripe."
        actions={
          <Button href="/store" variant="ghost" size="sm">
            View storefront
          </Button>
        }
      />

      {params.created && (
        <Alert tone="success" className="mb-6">
          Product added. Add size options by editing it in the database, or leave it
          as a single-size item.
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

      <h2 className="mb-3 mt-8 text-lg font-bold text-ink">Orders</h2>
      {orders.length === 0 ? (
        <p className="text-sm text-muted">No orders yet.</p>
      ) : (
        <DataTable>
          <TableHead columns={["Date", "Items", "Total", "Status", ""]} />
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell className="whitespace-nowrap text-muted">
                  {formatDate(order.created_at, "short")}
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
                  {order.status === "paid" && (
                    <form action={setOrder}>
                      <input type="hidden" name="order_id" value={order.id} />
                      <input type="hidden" name="status" value="fulfilled" />
                      <button
                        type="submit"
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Mark fulfilled
                      </button>
                    </form>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTable>
      )}
    </>
  );
}
