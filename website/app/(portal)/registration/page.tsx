import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { submitRegistrationAction } from "@/app/(portal)/registration/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireProfile } from "@/lib/auth";
import { isOpen, listForms, listRegistrations } from "@/lib/registration";
import { listMyPlayers } from "@/lib/players";
import { formatDate, formatMoney } from "@/lib/format";
import { REGISTRATION_STATUS_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "Registration" };

/** §16 Registration and tryout signup for the family's own players. */
export default async function RegistrationPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; error?: string }>;
}) {
  const flags = await searchParams;
  await requireProfile();

  const [forms, players, myRegistrations] = await Promise.all([
    listForms({ activeOnly: true }),
    listMyPlayers(),
    listRegistrations(),
  ]);

  const registeredKeys = new Set(
    myRegistrations.map((registration) => `${registration.form_id}:${registration.player_id}`),
  );

  return (
    <>
      <PageHeader
        title="Registration"
        description="Sign your players up for tryouts and the coming season."
      />

      {flags.submitted && (
        <Alert tone="success" className="mb-6">
          Registration submitted. Check your inbox for confirmation and next steps.
        </Alert>
      )}
      {flags.error && (
        <Alert tone="error" className="mb-6">
          {flags.error}
        </Alert>
      )}

      {players.length === 0 && (
        <Alert tone="warning" className="mb-6">
          Add a player to your account before registering.{" "}
          <Link href="/players/new" className="font-semibold underline">
            Add a player
          </Link>
          .
        </Alert>
      )}

      {/* §16 What this family has already submitted */}
      {myRegistrations.length > 0 && (
        <Card className="mb-6">
          <h2 className="mb-3 text-lg font-bold text-ink">Your registrations</h2>
          <ul className="divide-y divide-border">
            {myRegistrations.map((registration) => (
              <li key={registration.id} className="flex flex-wrap items-center gap-2 py-2.5">
                <span className="font-semibold text-ink">
                  {registration.player.first_name} {registration.player.last_name}
                </span>
                <span className="text-sm text-muted">{registration.form_name}</span>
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
                {!registration.paid && <Badge tone="danger">Fee unpaid</Badge>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {forms.length === 0 ? (
        <EmptyState
          title="Nothing open right now"
          description="Tryout and season registration will appear here when the organization opens it."
        />
      ) : (
        <div className="space-y-4">
          {forms.map((form) => {
            const status = isOpen(form);

            return (
              <Card key={form.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-ink">{form.name}</h2>
                      {form.kind === "tryout" && <Badge tone="primary">Tryout</Badge>}
                      {form.season && <Badge tone="neutral">{form.season}</Badge>}
                    </div>
                    {form.description && (
                      <p className="mt-1 text-sm text-muted">{form.description}</p>
                    )}
                    <p className="mt-2 text-sm text-muted">
                      {form.fee_cents > 0
                        ? `Fee: ${formatMoney(form.fee_cents)}`
                        : "No fee"}
                      {form.closes_at && ` · Closes ${formatDate(form.closes_at, "long")}`}
                    </p>
                  </div>
                </div>

                {!status.open ? (
                  <Alert tone="info" className="mt-4">
                    {status.reason}
                  </Alert>
                ) : players.length === 0 ? null : (
                  <form
                    action={submitRegistrationAction}
                    className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end"
                  >
                    <input type="hidden" name="form_id" value={form.id} />

                    <div className="flex-1">
                      <label
                        htmlFor={`player-${form.id}`}
                        className="block text-sm font-semibold text-ink"
                      >
                        Register which player?
                      </label>
                      <select
                        id={`player-${form.id}`}
                        name="player_id"
                        required
                        className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                      >
                        {players.map((player) => {
                          const already = registeredKeys.has(`${form.id}:${player.id}`);
                          return (
                            <option key={player.id} value={player.id} disabled={already}>
                              {player.first_name} {player.last_name}
                              {already ? " — already registered" : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <Button type="submit">Register</Button>
                  </form>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
