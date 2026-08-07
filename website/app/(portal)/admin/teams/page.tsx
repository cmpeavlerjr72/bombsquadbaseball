import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { archiveTeam, newTeam } from "@/app/(portal)/admin/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, FormTextarea } from "@/components/ui/FormField";
import { requirePermission } from "@/lib/auth";
import { listTeams } from "@/lib/teams";

export const metadata: Metadata = { title: "Teams" };

/** §4 Team Management — create, edit, archive, and assign coaches. */
export default async function AdminTeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ archived?: string; error?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("teams.manage");

  const showArchived = params.archived === "1";
  const teams = await listTeams({ includeArchived: true });
  const visible = teams.filter((team) => team.archived === showArchived);

  return (
    <>
      <PageHeader
        title={showArchived ? "Archived teams" : "Teams"}
        description="Archiving keeps a team's history — events, attendance, and payments stay intact."
        actions={
          <Button
            href={showArchived ? "/admin/teams" : "/admin/teams?archived=1"}
            variant="ghost"
            size="sm"
          >
            {showArchived ? "Active teams" : "View archived"}
          </Button>
        }
      />

      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {visible.length === 0 ? (
            <EmptyState
              title={showArchived ? "Nothing archived" : "No teams yet"}
              description={
                showArchived
                  ? "Teams you archive will be listed here."
                  : "Create your first team to start assigning players."
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {visible.map((team) => (
                <Card key={team.id}>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/admin/teams/${team.id}`}
                      className="text-lg font-bold text-ink hover:text-primary"
                    >
                      {team.name}
                    </Link>
                    {team.age_division && <Badge tone="primary">{team.age_division}</Badge>}
                  </div>

                  {team.season && <p className="text-sm text-muted">{team.season}</p>}

                  <p className="mt-3 text-sm text-muted">
                    {team.player_count} player{team.player_count === 1 ? "" : "s"} ·{" "}
                    {team.coach_count} coach{team.coach_count === 1 ? "" : "es"}
                  </p>

                  <div className="mt-4 flex gap-2">
                    <Button href={`/admin/teams/${team.id}`} variant="ghost" size="sm">
                      Manage
                    </Button>
                    <form action={archiveTeam}>
                      <input type="hidden" name="team_id" value={team.id} />
                      <input
                        type="hidden"
                        name="archived"
                        value={team.archived ? "false" : "true"}
                      />
                      <Button type="submit" variant="ghost" size="sm">
                        {team.archived ? "Restore" : "Archive"}
                      </Button>
                    </form>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Create a team</h2>
          <form action={newTeam} className="space-y-4">
            <FormField label="Team name" name="name" required placeholder="12U Fuse" />
            <FormField label="Age division" name="age_division" placeholder="12U" />
            <FormField label="Season" name="season" placeholder="2026 Spring" />
            <FormTextarea label="Description" name="description" rows={3} />
            <Button type="submit" className="w-full">
              Create team
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
