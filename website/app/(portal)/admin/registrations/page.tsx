import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { reviewRegistration } from "@/app/(portal)/admin/actions";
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
import { requirePermission } from "@/lib/auth";
import { canApprove, getForm, listForms, listRegistrations } from "@/lib/registration";
import { formatDate, formatMoney } from "@/lib/format";
import { REGISTRATION_STATUS_LABELS, type RegistrationStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Registrations" };

/**
 * §16 Registration approval workflow.
 *
 * Approval is blocked until required documents are signed and the fee is paid,
 * and the reason is shown inline — an admin should not have to remember the
 * rule or check two other screens.
 */
export default async function AdminRegistrationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("registration.manage");

  const [registrations, forms] = await Promise.all([
    listRegistrations(
      params.status ? { status: params.status as RegistrationStatus } : {},
    ),
    listForms(),
  ]);

  // Work out blockers for anything still awaiting a decision.
  const withBlockers = await Promise.all(
    registrations.map(async (registration) => {
      if (registration.status !== "submitted") {
        return { registration, blockers: [] as string[] };
      }
      const form = await getForm(registration.form_id);
      if (!form) return { registration, blockers: [] as string[] };
      const check = await canApprove(registration, form);
      return { registration, blockers: check.blockers };
    }),
  );

  const counts = {
    submitted: registrations.filter((r) => r.status === "submitted").length,
    approved: registrations.filter((r) => r.status === "approved").length,
    waitlisted: registrations.filter((r) => r.status === "waitlisted").length,
  };

  return (
    <>
      <PageHeader
        title="Registrations"
        description="Review submissions, manage the waitlist, and approve players onto the roster."
        actions={
          <Button href="/admin/reports?report=registration_status" variant="ghost" size="sm">
            Export
          </Button>
        }
      />

      <StatGrid>
        <StatCard
          label="Awaiting review"
          value={counts.submitted}
          tone={counts.submitted > 0 ? "alert" : "default"}
        />
        <StatCard label="Approved" value={counts.approved} />
        <StatCard label="Waitlisted" value={counts.waitlisted} />
        <StatCard label="Open forms" value={forms.filter((f) => f.active).length} />
      </StatGrid>

      <div className="my-6 flex flex-wrap gap-2">
        {["", "submitted", "approved", "waitlisted", "rejected"].map((status) => (
          <a
            key={status || "all"}
            href={status ? `/admin/registrations?status=${status}` : "/admin/registrations"}
            aria-current={(params.status ?? "") === status ? "page" : undefined}
            className={`rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
              (params.status ?? "") === status
                ? "border-primary bg-primary text-white"
                : "border-border bg-surface text-ink hover:border-primary"
            }`}
          >
            {status ? REGISTRATION_STATUS_LABELS[status as RegistrationStatus] : "All"}
          </a>
        ))}
      </div>

      {registrations.length === 0 ? (
        <EmptyState
          title="No registrations yet"
          description="Submissions appear here as families register their players."
        />
      ) : (
        <DataTable>
          <TableHead
            columns={["Submitted", "Player", "Form", "Fee", "Status", "Decision"]}
          />
          <TableBody>
            {withBlockers.map(({ registration, blockers }) => (
              <TableRow key={registration.id}>
                <TableCell className="whitespace-nowrap text-muted">
                  {formatDate(registration.created_at, "short")}
                </TableCell>
                <TableCell>
                  <span className="font-medium text-ink">
                    {registration.player.last_name}, {registration.player.first_name}
                  </span>
                  {registration.player.age_division && (
                    <span className="ml-2">
                      <Badge tone="neutral">{registration.player.age_division}</Badge>
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-muted">{registration.form_name}</TableCell>
                <TableCell>
                  {registration.paid ? (
                    <Badge tone="success">Paid</Badge>
                  ) : (
                    <Badge tone="danger">Unpaid</Badge>
                  )}
                </TableCell>
                <TableCell>
                  <Badge
                    tone={
                      registration.status === "approved"
                        ? "success"
                        : registration.status === "waitlisted"
                          ? "warning"
                          : registration.status === "rejected"
                            ? "danger"
                            : "info"
                    }
                  >
                    {REGISTRATION_STATUS_LABELS[registration.status]}
                    {registration.waitlist_position
                      ? ` #${registration.waitlist_position}`
                      : ""}
                  </Badge>
                </TableCell>
                <TableCell>
                  {registration.status === "submitted" ? (
                    <div>
                      <span className="flex gap-2">
                        <ReviewButton
                          registrationId={registration.id}
                          status="approved"
                          label="Approve"
                          disabled={blockers.length > 0}
                        />
                        <ReviewButton
                          registrationId={registration.id}
                          status="waitlisted"
                          label="Waitlist"
                        />
                        <ReviewButton
                          registrationId={registration.id}
                          status="rejected"
                          label="Reject"
                        />
                      </span>
                      {blockers.length > 0 && (
                        <p className="mt-1 text-xs text-primary">{blockers.join(" ")}</p>
                      )}
                    </div>
                  ) : (
                    <span className="text-xs text-muted">
                      {registration.reviewed_at
                        ? formatDate(registration.reviewed_at, "short")
                        : "—"}
                    </span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTable>
      )}

      <Card className="mt-8">
        <h2 className="mb-3 text-lg font-bold text-ink">Registration forms</h2>
        {forms.length === 0 ? (
          <p className="text-sm text-muted">
            No forms yet. Forms are created directly in the database for now — see
            the README for the SQL snippet.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {forms.map((form) => (
              <li key={form.id} className="flex flex-wrap items-center gap-2 py-2.5">
                <span className="font-semibold text-ink">{form.name}</span>
                <Badge tone={form.active ? "success" : "neutral"}>
                  {form.active ? "Open" : "Closed"}
                </Badge>
                <span className="text-sm text-muted">
                  {form.fee_cents > 0 ? formatMoney(form.fee_cents) : "No fee"}
                  {form.capacity ? ` · capacity ${form.capacity}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function ReviewButton({
  registrationId,
  status,
  label,
  disabled,
}: {
  registrationId: string;
  status: RegistrationStatus;
  label: string;
  disabled?: boolean;
}) {
  return (
    <form action={reviewRegistration}>
      <input type="hidden" name="registration_id" value={registrationId} />
      <input type="hidden" name="status" value={status} />
      <button
        type="submit"
        disabled={disabled}
        title={disabled ? "Blocked until fees and documents are complete" : undefined}
        className="text-xs font-semibold text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted disabled:no-underline"
      >
        {label}
      </button>
    </form>
  );
}
