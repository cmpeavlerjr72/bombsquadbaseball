import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { addCoach, dropCoach, saveTeam, unassignPlayer } from "@/app/(portal)/admin/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField, FormTextarea } from "@/components/ui/FormField";
import { requirePermission } from "@/lib/auth";
import { getRoster, getTeam, getTeamCoaches } from "@/lib/teams";
import { createClient } from "@/lib/supabase/server";
import { ROLE_LABELS, type Profile } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const team = await getTeam(id);
  return { title: team?.name ?? "Team" };
}

/** §4 Team Management detail — edit, roster, and coach assignment. */
export default async function AdminTeamPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string; coach?: string }>;
}) {
  const { id } = await params;
  const flags = await searchParams;
  await requirePermission("teams.manage");

  const team = await getTeam(id);
  if (!team) notFound();

  const supabase = await createClient();
  const [roster, coaches, { data: people }] = await Promise.all([
    getRoster(team.id),
    getTeamCoaches(team.id),
    supabase
      .from("profiles")
      .select("id, first_name, last_name, role")
      .eq("archived", false)
      .order("last_name"),
  ]);

  const coachIds = new Set(coaches.map((coach) => coach.id));
  const candidates = ((people ?? []) as Pick<Profile, "id" | "first_name" | "last_name" | "role">[])
    .filter((person) => !coachIds.has(person.id));

  return (
    <>
      <PageHeader
        title={team.name}
        description={[team.age_division, team.season].filter(Boolean).join(" · ")}
        actions={
          <>
            <Button href={`/coach/${team.slug}`} variant="ghost" size="sm">
              Coach view
            </Button>
            <Button href="/admin/teams" variant="ghost" size="sm">
              All teams
            </Button>
          </>
        }
      />

      {flags.saved && (
        <Alert tone="success" className="mb-6">
          Team updated.
        </Alert>
      )}
      {flags.coach === "added" && (
        <Alert tone="success" className="mb-6">
          Coach assigned. If they were a parent account, their role was upgraded so
          they can see staff screens.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">Roster</h2>
              <Link
                href={`/admin/players?team=${team.id}`}
                className="text-sm font-semibold text-primary hover:underline"
              >
                Assign players
              </Link>
            </div>

            {roster.length === 0 ? (
              <p className="text-sm text-muted">
                No players yet. Assign them from the Players screen.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {roster.map((entry) => (
                  <li
                    key={entry.player.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/players/${entry.player.id}`}
                        className="font-medium text-ink hover:text-primary"
                      >
                        {entry.player.last_name}, {entry.player.first_name}
                      </Link>
                      {entry.roster_type === "tournament_only" && (
                        <span className="ml-2">
                          <Badge tone="warning">Tournament only</Badge>
                        </span>
                      )}
                    </div>

                    <form action={unassignPlayer}>
                      <input type="hidden" name="player_id" value={entry.player.id} />
                      <input type="hidden" name="team_id" value={team.id} />
                      <button
                        type="submit"
                        className="text-xs font-semibold text-muted hover:text-primary"
                      >
                        Remove
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-4 text-lg font-bold text-ink">Team details</h2>
            <form action={saveTeam} className="space-y-4">
              <input type="hidden" name="team_id" value={team.id} />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Name" name="name" required defaultValue={team.name} />
                <FormField
                  label="Age division"
                  name="age_division"
                  defaultValue={team.age_division ?? ""}
                />
                <FormField label="Season" name="season" defaultValue={team.season ?? ""} />
                <FormField
                  label="Team logo URL"
                  name="logo_url"
                  defaultValue={team.logo_url ?? ""}
                  placeholder="/brand/team-badge-8u.png"
                  hint="Optional. Shown on the team's pages."
                />
              </div>
              <FormTextarea
                label="Description"
                name="description"
                rows={3}
                defaultValue={team.description ?? ""}
              />
              <div className="flex justify-end">
                <Button type="submit">Save changes</Button>
              </div>
            </form>
          </Card>
        </div>

        <Card>
          <h2 className="mb-3 text-lg font-bold text-ink">Coaches</h2>

          {coaches.length === 0 ? (
            <p className="text-sm text-muted">No coaches assigned yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {coaches.map((coach) => (
                <li key={coach.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">
                      {coach.first_name} {coach.last_name}
                    </p>
                    <p className="text-xs text-muted">
                      {coach.is_head ? "Head coach" : "Assistant coach"}
                    </p>
                  </div>
                  <form action={dropCoach}>
                    <input type="hidden" name="team_id" value={team.id} />
                    <input type="hidden" name="profile_id" value={coach.id} />
                    <button
                      type="submit"
                      className="text-xs font-semibold text-muted hover:text-primary"
                    >
                      Remove
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}

          <form action={addCoach} className="mt-4 space-y-3 border-t border-border pt-4">
            <input type="hidden" name="team_id" value={team.id} />
            <div>
              <label htmlFor="profile_id" className="block text-sm font-semibold text-ink">
                Assign a coach
              </label>
              <select
                id="profile_id"
                name="profile_id"
                required
                className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="">Choose a person…</option>
                {candidates.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.last_name}, {person.first_name} ({ROLE_LABELS[person.role]})
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2.5">
              <input
                type="checkbox"
                name="is_head"
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span className="text-sm text-ink">Head coach</span>
            </label>

            <Button type="submit" variant="ghost" size="sm" className="w-full">
              Assign coach
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
