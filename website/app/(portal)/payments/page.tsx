import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { payCharges } from "@/app/(portal)/payments/actions";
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
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { requireProfile } from "@/lib/auth";
import { listMyCharges, listMyPayments, outstandingTotal } from "@/lib/payments";
import { isStripeConfigured } from "@/lib/env";
import { formatDate, formatMoney } from "@/lib/format";
import { CHARGE_TYPE_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "Payments" };

/** §15 Payment history, outstanding balances, and checkout. */
export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string; canceled?: string; error?: string }>;
}) {
  const flags = await searchParams;
  await requireProfile();

  const [charges, payments] = await Promise.all([listMyCharges(), listMyPayments()]);

  const unpaid = charges.filter((charge) => charge.status === "unpaid");
  const balance = outstandingTotal(charges);
  const paidTotal = payments.reduce((sum, payment) => sum + payment.amount_cents, 0);

  return (
    <>
      <PageHeader
        title="Payments"
        description="Registration fees, dues, and anything else owed."
      />

      {flags.paid && (
        <Alert tone="success" className="mb-6">
          Payment received — thank you. Your balance updates within a few seconds.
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

      <StatGrid>
        <StatCard
          label="Balance due"
          value={formatMoney(balance)}
          tone={balance > 0 ? "alert" : "default"}
        />
        <StatCard label="Unpaid items" value={unpaid.length} />
        <StatCard label="Paid to date" value={formatMoney(paidTotal)} />
        <StatCard label="Payments made" value={payments.length} />
      </StatGrid>

      <div className="mt-6 space-y-6">
        <Card>
          <h2 className="mb-3 text-lg font-bold text-ink">Outstanding</h2>

          {unpaid.length === 0 ? (
            <EmptyState
              title="You're all paid up"
              description="New charges appear here when the organization raises them."
            />
          ) : (
            <form action={payCharges}>
              <DataTable>
                <TableHead columns={["", "Item", "Player", "Due", "Amount"]} />
                <TableBody>
                  {unpaid.map((charge) => (
                    <TableRow key={charge.id}>
                      <TableCell className="w-10">
                        <input
                          type="checkbox"
                          name="charge_ids"
                          value={charge.id}
                          defaultChecked
                          aria-label={`Pay ${charge.description}`}
                          className="h-4 w-4 accent-[var(--color-primary)]"
                        />
                      </TableCell>
                      <TableCell>
                        <span className="font-medium text-ink">{charge.description}</span>
                        <span className="ml-2">
                          <Badge tone="neutral">{CHARGE_TYPE_LABELS[charge.type]}</Badge>
                        </span>
                      </TableCell>
                      <TableCell className="text-muted">
                        {charge.player_name ?? "—"}
                      </TableCell>
                      <TableCell className="text-muted">
                        {charge.due_date ? formatDate(charge.due_date, "short") : "—"}
                      </TableCell>
                      <TableCell className="font-semibold text-ink">
                        {formatMoney(charge.amount_cents - charge.paid_cents)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-muted">
                  Card payments are processed securely by Stripe.
                </p>
                <Button type="submit" disabled={!isStripeConfigured()}>
                  Pay selected
                </Button>
              </div>

              {!isStripeConfigured() && (
                <Alert tone="warning" className="mt-3">
                  Online payment is not switched on yet. Add your Stripe keys to
                  enable checkout.
                </Alert>
              )}
            </form>
          )}
        </Card>

        {/* §15 Payment history + automatic receipts */}
        <Card>
          <h2 className="mb-3 text-lg font-bold text-ink">Payment history</h2>

          {payments.length === 0 ? (
            <p className="text-sm text-muted">No payments yet.</p>
          ) : (
            <DataTable>
              <TableHead columns={["Date", "Amount", "Receipt"]} />
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment.id}>
                    <TableCell className="text-muted">
                      {formatDate(payment.paid_at, "long")}
                    </TableCell>
                    <TableCell className="font-semibold text-ink">
                      {formatMoney(payment.amount_cents)}
                    </TableCell>
                    <TableCell>
                      {payment.receipt_url ? (
                        <a
                          href={payment.receipt_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-primary hover:underline"
                        >
                          View receipt
                        </a>
                      ) : (
                        <span className="text-muted">Emailed</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </DataTable>
          )}
        </Card>
      </div>
    </>
  );
}
