import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { markChargePaid, newCharge, voidChargeAction } from "@/app/(portal)/admin/actions";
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
import { FormField, FormSelect } from "@/components/ui/FormField";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { requirePermission } from "@/lib/auth";
import { listAllCharges, outstandingTotal } from "@/lib/payments";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatMoney } from "@/lib/format";
import { CHARGE_TYPE_LABELS, type ChargeType, type Profile } from "@/lib/types";

export const metadata: Metadata = { title: "Payments" };

const TYPES = Object.keys(CHARGE_TYPE_LABELS) as ChargeType[];

/** §15 Admin payments — raise charges, see balances, record cash and cheques. */
export default async function AdminPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ charged?: string; error?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("payments.manage");

  const supabase = await createClient();
  const [charges, { data: people }] = await Promise.all([
    listAllCharges(),
    supabase
      .from("profiles")
      .select("id, first_name, last_name, email")
      .eq("archived", false)
      .order("last_name"),
  ]);

  const families = (people ?? []) as Pick<
    Profile,
    "id" | "first_name" | "last_name" | "email"
  >[];

  const unpaid = charges.filter((charge) => charge.status === "unpaid");
  const collected = charges.reduce((sum, charge) => sum + charge.paid_cents, 0);

  return (
    <>
      <PageHeader
        title="Payments"
        description="Raise charges, track balances, and record payments taken at the field."
      />

      {params.charged && (
        <Alert tone="success" className="mb-6">
          Created {params.charged} charge{params.charged === "1" ? "" : "s"}.
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      <StatGrid>
        <StatCard
          label="Outstanding"
          value={formatMoney(outstandingTotal(charges))}
          tone={unpaid.length > 0 ? "alert" : "default"}
        />
        <StatCard label="Unpaid charges" value={unpaid.length} />
        <StatCard label="Collected" value={formatMoney(collected)} />
        <StatCard label="Total charges" value={charges.length} />
      </StatGrid>

      <Card className="mt-6">
        <h2 className="mb-4 text-lg font-bold text-ink">Raise a charge</h2>
        <form action={newCharge} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Description"
              name="description"
              required
              placeholder="2026 Spring season dues"
            />
            <FormField label="Amount" name="amount" required placeholder="150.00" />
            <FormSelect label="Type" name="type" defaultValue="dues">
              {TYPES.map((type) => (
                <option key={type} value={type}>
                  {CHARGE_TYPE_LABELS[type]}
                </option>
              ))}
            </FormSelect>
            <FormField label="Due date" name="due_date" type="date" />
          </div>

          <div>
            <label htmlFor="profile_ids" className="block text-sm font-semibold text-ink">
              Bill to <span className="text-primary">*</span>
            </label>
            <select
              id="profile_ids"
              name="profile_ids"
              multiple
              size={8}
              required
              className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            >
              {families.map((family) => (
                <option key={family.id} value={family.id}>
                  {family.last_name}, {family.first_name} — {family.email}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-muted">
              Hold Ctrl (or Cmd on a Mac) to bill several families the same amount.
            </p>
          </div>

          <div className="flex justify-end">
            <Button type="submit">Create charge</Button>
          </div>
        </form>
      </Card>

      <h2 className="mb-3 mt-8 text-lg font-bold text-ink">All charges</h2>
      {charges.length === 0 ? (
        <p className="text-sm text-muted">No charges yet.</p>
      ) : (
        <DataTable>
          <TableHead
            columns={["Raised", "Description", "Player", "Amount", "Paid", "Status", ""]}
          />
          <TableBody>
            {charges.map((charge) => (
              <TableRow key={charge.id}>
                <TableCell className="whitespace-nowrap text-muted">
                  {formatDate(charge.created_at, "short")}
                </TableCell>
                <TableCell className="font-medium text-ink">
                  {charge.description}
                </TableCell>
                <TableCell className="text-muted">{charge.player_name ?? "—"}</TableCell>
                <TableCell className="text-ink">
                  {formatMoney(charge.amount_cents)}
                </TableCell>
                <TableCell className="text-muted">
                  {formatMoney(charge.paid_cents)}
                </TableCell>
                <TableCell>
                  <Badge
                    tone={
                      charge.status === "paid"
                        ? "success"
                        : charge.status === "void"
                          ? "neutral"
                          : "danger"
                    }
                  >
                    {charge.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  {charge.status === "unpaid" && (
                    <span className="flex gap-2">
                      <form action={markChargePaid}>
                        <input type="hidden" name="charge_id" value={charge.id} />
                        <input type="hidden" name="profile_id" value={charge.profile_id} />
                        <input
                          type="hidden"
                          name="amount_cents"
                          value={charge.amount_cents - charge.paid_cents}
                        />
                        <button
                          type="submit"
                          title="Record a cash or cheque payment"
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Mark paid
                        </button>
                      </form>
                      <form action={voidChargeAction}>
                        <input type="hidden" name="charge_id" value={charge.id} />
                        <button
                          type="submit"
                          className="text-xs font-semibold text-muted hover:text-ink"
                        >
                          Void
                        </button>
                      </form>
                    </span>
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
