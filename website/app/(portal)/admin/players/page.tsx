import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { assignPlayers, changePlayerStatus } from "@/app/(portal)/admin/actions";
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
import { requirePermission } from "@/lib/auth";
import { listDivisions, listPlayers } from "@/lib/players";
import { listTeams } from "@/lib/teams";
import { ageInYears, formatPhone } from "@/lib/format";
import {
  PLAYER_STATUS_LABELS,
  type PlayerStatus,
} from "@/lib/types";

export const metadata: Metadata = { title: "Players" };

const STATUSES = Object.keys(PLAYER_STATUS_LABELS) as PlayerStatus[];

/**
 * §3 Administrator Player Assignment.
 *
 * Search, filter, the Unassigned Players list, bulk team assignment (including
 * tournament-only rosters), and per-player status changes — all on one screen,
 * because that is how an admin actually works through a new season's signups.
 */
export default async function AdminPlayersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    team?: string;
    division?: string;
    assigned?: string;
    grouped?: string;
    error?: string;
  }>;
}) {
  const params = await searchParams;
  await requirePermission("players.view_all");

  const [players, teams, divisions] = await Promise.all([
    listPlayers({
      search: params.q,
      status: (params.status as PlayerStatus) || "all",
      teamId: params.team ?? "all",
      division: params.division,
    }),
    listTeams(),
    listDivisions(),
  ]);

  return (
    <>
      <PageHeader
        title="Players"
        description="Assign players to teams and groups, and manage their registration status."
        actions={
          <Button href="/admin/reports?report=player_roster" variant="ghost" size="sm">
            Export roster
          </Button>
        }
      />

      {params.assigned && (
        <Alert tone="success" className="mb-6">
          Assigned {params.assigned} player{params.assigned === "1" ? "" : "s"}.
        </Alert>
      )}
      {params.grouped && (
        <Alert tone="success" className="mb-6">
          Players added to the selected groups.
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      {/* §3 Search and filter */}
      <Card className="mb-4">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <label htmlFor="q" className="block text-xs font-bold uppercase tracking-wide text-muted">
              Search
            </label>
            <input
              id="q"
              type="search"
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Name…"
              className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div>
            <label htmlFor="status" className="block text-xs font-bold uppercase tracking-wide text-muted">
              Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue={params.status ?? ""}
              className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="">All</option>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {PLAYER_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="team" className="block text-xs font-bold uppercase tracking-wide text-muted">
              Team
            </label>
            <select
              id="team"
              name="team"
              defaultValue={params.team ?? ""}
              className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="">All</option>
              <option value="unassigned">Unassigned</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label
                htmlFor="division"
                className="block text-xs font-bold uppercase tracking-wide text-muted"
              >
                Division
              </label>
              <select
                id="division"
                name="division"
                defaultValue={params.division ?? ""}
                className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              >
                <option value="">All</option>
                {divisions.map((division) => (
                  <option key={division} value={division}>
                    {division}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" size="sm">
              Filter
            </Button>
          </div>
        </form>
      </Card>

      {players.length === 0 ? (
        <EmptyState
          title="No players match"
          description="Players appear here once families register them."
        />
      ) : (
        /* §3 Bulk assignment — the checkboxes and the team picker share one form */
        <form action={assignPlayers}>
          <Card className="mb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label
                  htmlFor="team_id"
                  className="block text-xs font-bold uppercase tracking-wide text-muted"
                >
                  Assign selected to
                </label>
                <select
                  id="team_id"
                  name="team_id"
                  className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="">Choose a team…</option>
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                      {team.age_division ? ` (${team.age_division})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="roster_type"
                  className="block text-xs font-bold uppercase tracking-wide text-muted"
                >
                  Roster type
                </label>
                <select
                  id="roster_type"
                  name="roster_type"
                  className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                >
                  <option value="full">Full roster</option>
                  <option value="tournament_only">Tournament only</option>
                </select>
              </div>

              <Button type="submit">Assign</Button>
            </div>
          </Card>

          <DataTable>
            <TableHead
              columns={["", "Player", "Age", "Division", "Status", "Teams", "Guardian"]}
            />
            <TableBody>
              {players.map((player) => (
                <TableRow key={player.id}>
                  <TableCell className="w-10">
                    <input
                      type="checkbox"
                      name="player_ids"
                      value={player.id}
                      aria-label={`Select ${player.first_name} ${player.last_name}`}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/players/${player.id}`}
                      className="font-medium text-ink hover:text-primary"
                    >
                      {player.last_name}, {player.first_name}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted">
                    {ageInYears(player.date_of_birth)}
                  </TableCell>
                  <TableCell>
                    {player.age_division && <Badge tone="neutral">{player.age_division}</Badge>}
                  </TableCell>
                  <TableCell>
                    <Badge tone={player.status === "active" ? "success" : "neutral"}>
                      {PLAYER_STATUS_LABELS[player.status]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {player.teams.length === 0 ? (
                      <span className="text-xs text-muted">Unassigned</span>
                    ) : (
                      <span className="flex flex-wrap gap-1">
                        {player.teams.map((team) => (
                          <Badge
                            key={team.id}
                            tone={team.roster_type === "tournament_only" ? "warning" : "info"}
                          >
                            {team.name}
                          </Badge>
                        ))}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-muted">
                    {player.guardians[0] ? (
                      <span className="block text-xs">
                        {player.guardians[0].first_name} {player.guardians[0].last_name}
                        <br />
                        {formatPhone(player.guardians[0].phone) || player.guardians[0].email}
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </DataTable>
        </form>
      )}

      {/* §3 Prospect / Waitlist / Inactive — separate form so it posts alone */}
      {players.length > 0 && (
        <Card className="mt-4">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">
            Change a player&apos;s status
          </h2>
          <form action={changePlayerStatus} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="player_id" className="sr-only">
                Player
              </label>
              <select
                id="player_id"
                name="player_id"
                className="w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              >
                {players.map((player) => (
                  <option key={player.id} value={player.id}>
                    {player.last_name}, {player.first_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="new_status" className="sr-only">
                New status
              </label>
              <select
                id="new_status"
                name="status"
                className="w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
              >
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {PLAYER_STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" variant="ghost">
              Update status
            </Button>
          </form>
        </Card>
      )}
    </>
  );
}
