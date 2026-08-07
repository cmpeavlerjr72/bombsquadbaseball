import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField, FormSelect } from "@/components/ui/FormField";
import { dropGuardian, inviteGuardian } from "@/app/(portal)/players/actions";
import { requireProfile } from "@/lib/auth";
import { getEmergencyContacts, getPlayer } from "@/lib/players";
import { getPlayerAttendanceHistory, attendanceRate } from "@/lib/attendance";
import { GUARDIAN_RELATIONSHIPS } from "@/content/baseball";
import { ageInYears, formatDate, formatPhone } from "@/lib/format";
import { PLAYER_STATUS_LABELS } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const player = await getPlayer(id);
  return {
    title: player ? `${player.first_name} ${player.last_name}` : "Player",
  };
}

/** §2 Player profile. Visible to guardians and the player's coaches only (RLS). */
export default async function PlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ created?: string; saved?: string; guardian?: string; error?: string }>;
}) {
  const { id } = await params;
  const flags = await searchParams;
  await requireProfile();

  const player = await getPlayer(id);
  if (!player) notFound();

  const [contacts, history] = await Promise.all([
    getEmergencyContacts(id),
    getPlayerAttendanceHistory(id),
  ]);

  const rate = attendanceRate(history);

  return (
    <>
      <PageHeader
        title={`${player.first_name} ${player.last_name}`}
        description={`${formatDate(player.date_of_birth, "long")} · ${ageInYears(
          player.date_of_birth,
        )} years old${player.age_division ? ` · ${player.age_division}` : ""}`}
        actions={
          <Button href={`/players/${player.id}/edit`} size="sm">
            Edit profile
          </Button>
        }
      />

      {flags.created && (
        <Alert tone="success" className="mb-6">
          Player added. Register them for a tryout or season from the Registration page.
        </Alert>
      )}
      {flags.saved && (
        <Alert tone="success" className="mb-6">
          Changes saved.
        </Alert>
      )}
      {flags.guardian === "added" && (
        <Alert tone="success" className="mb-6">
          Guardian added — they can now see this player from their own account.
        </Alert>
      )}
      {flags.error && (
        <Alert tone="error" className="mb-6">
          {flags.error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="mb-3 text-lg font-bold text-ink">Profile</h2>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <Detail label="Status" value={PLAYER_STATUS_LABELS[player.status]} />
              <Detail label="Age division" value={player.age_division ?? "—"} />
              <Detail label="Preferred name" value={player.preferred_name || "—"} />
              <Detail label="Jersey preference" value={player.jersey_number_preference || "—"} />
              <Detail label="Primary position" value={player.primary_position || "—"} />
              <Detail label="Secondary position" value={player.secondary_position || "—"} />
              <Detail label="Bats" value={player.bats || "—"} />
              <Detail label="Throws" value={player.throws || "—"} />
              <Detail label="School" value={player.school || "—"} />
              <Detail
                label="Graduation year"
                value={player.grad_year ? String(player.grad_year) : "—"}
              />
            </dl>
          </Card>

          <Card>
            <h2 className="mb-3 text-lg font-bold text-ink">Uniform</h2>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
              <Detail label="Jersey" value={player.uniform_jersey_size || "—"} />
              <Detail label="Pants" value={player.uniform_pant_size || "—"} />
              <Detail label="Hat" value={player.uniform_hat_size || "—"} />
            </dl>
          </Card>

          <Card>
            <h2 className="mb-3 text-lg font-bold text-ink">Medical</h2>
            <dl className="space-y-3">
              <Detail label="Allergies" value={player.allergies || "None recorded"} />
              <Detail label="Notes" value={player.medical_notes || "None recorded"} />
              <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                <Detail label="Physician" value={player.physician_name || "—"} />
                <Detail label="Physician phone" value={formatPhone(player.physician_phone) || "—"} />
                <Detail label="Insurance" value={player.insurance_provider || "—"} />
                <Detail label="Policy number" value={player.insurance_policy_number || "—"} />
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="mb-3 text-lg font-bold text-ink">Emergency contacts</h2>
            {contacts.length === 0 ? (
              <p className="text-sm text-muted">
                None on file.{" "}
                <a href={`/players/${player.id}/edit`} className="font-semibold text-primary hover:underline">
                  Add one
                </a>
                .
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {contacts.map((contact) => (
                  <li key={contact.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                    <span className="font-semibold text-ink">{contact.name}</span>
                    {contact.relationship && (
                      <span className="text-sm text-muted">{contact.relationship}</span>
                    )}
                    <a
                      href={`tel:${contact.phone.replace(/\D/g, "")}`}
                      className="text-sm font-semibold text-primary hover:underline"
                    >
                      {formatPhone(contact.phone)}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-2 text-lg font-bold text-ink">Teams</h2>
            {player.teams.length === 0 ? (
              <p className="text-sm text-muted">
                Not assigned yet. An administrator places players on teams after
                registration.
              </p>
            ) : (
              <ul className="space-y-2">
                {player.teams.map((team) => (
                  <li key={team.id} className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{team.name}</span>
                    {team.roster_type === "tournament_only" && (
                      <Badge tone="warning">Tournament only</Badge>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {rate !== null && (
            <Card>
              <h2 className="mb-2 text-lg font-bold text-ink">Attendance</h2>
              <p className="text-3xl font-extrabold text-ink">{rate}%</p>
              <p className="text-xs text-muted">
                Across {history.length} event{history.length === 1 ? "" : "s"}
              </p>
            </Card>
          )}

          {/* §1 A second guardian gets their own account rather than a shared login. */}
          <Card>
            <h2 className="mb-2 text-lg font-bold text-ink">Guardians</h2>
            <ul className="divide-y divide-border">
              {player.guardians.map((guardian) => (
                <li key={guardian.id} className="flex items-start justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">
                      {guardian.first_name} {guardian.last_name}
                    </p>
                    <p className="truncate text-xs text-muted">{guardian.email}</p>
                  </div>
                  {player.guardians.length > 1 && (
                    <form action={dropGuardian}>
                      <input type="hidden" name="player_id" value={player.id} />
                      <input type="hidden" name="profile_id" value={guardian.id} />
                      <button
                        type="submit"
                        className="text-xs font-semibold text-muted hover:text-primary"
                      >
                        Remove
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>

            <form action={inviteGuardian} className="mt-4 space-y-3 border-t border-border pt-4">
              <input type="hidden" name="player_id" value={player.id} />
              <FormField
                label="Add a guardian"
                name="email"
                type="email"
                placeholder="their@email.com"
                hint="They must already have an account."
              />
              <FormSelect label="Relationship" name="relationship">
                {GUARDIAN_RELATIONSHIPS.map((relationship) => (
                  <option key={relationship} value={relationship}>
                    {relationship}
                  </option>
                ))}
              </FormSelect>
              <Button type="submit" variant="ghost" size="sm" className="w-full">
                Add guardian
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line text-sm text-ink">{value}</dd>
    </div>
  );
}
