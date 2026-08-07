import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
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
import { requireStaff } from "@/lib/auth";
import { getRoster, getTeam, getTeamCoaches } from "@/lib/teams";
import { listEvents } from "@/lib/events";
import { formatDate, formatPhone } from "@/lib/format";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const team = await getTeam(slug);
  return { title: team?.name ?? "Team" };
}

/**
 * §7 Coach Dashboard — roster, player contact information, team calendar, and
 * a link into attendance for each event.
 */
export default async function CoachTeamPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  await requireStaff();

  const team = await getTeam(slug);
  if (!team) notFound();

  const today = new Date().toISOString().slice(0, 10);
  const [roster, coaches, upcoming] = await Promise.all([
    getRoster(team.id),
    getTeamCoaches(team.id),
    listEvents({ from: today, teamId: team.id }),
  ]);

  const tournamentOnly = roster.filter((entry) => entry.roster_type === "tournament_only");

  return (
    <>
      {team.logo_url && (
        <div className="mb-4 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={team.logo_url}
            alt={`${team.name} logo`}
            className="h-16 w-16 rounded-lg object-contain"
          />
        </div>
      )}

      <PageHeader
        title={team.name}
        description={[team.age_division, team.season].filter(Boolean).join(" · ")}
        actions={
          <>
            <Button href="/admin/events/new" variant="ghost" size="sm">
              New event
            </Button>
            <Button href={`/calendar`} size="sm">
              Team calendar
            </Button>
          </>
        }
      />

      <StatGrid>
        <StatCard label="Players" value={roster.length} />
        <StatCard label="Tournament only" value={tournamentOnly.length} />
        <StatCard label="Coaches" value={coaches.length} />
        <StatCard label="Upcoming events" value={upcoming.length} />
      </StatGrid>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            <h2 className="mb-3 text-lg font-bold text-ink">Roster &amp; contacts</h2>

            {roster.length === 0 ? (
              <EmptyState
                title="No players on this roster yet"
                description="An administrator assigns players from the Players screen."
              />
            ) : (
              <DataTable>
                <TableHead
                  columns={["Player", "#", "Positions", "Guardian", "Contact"]}
                />
                <TableBody>
                  {roster.map((entry) => (
                    <TableRow key={entry.player.id}>
                      <TableCell>
                        <Link
                          href={`/players/${entry.player.id}`}
                          className="font-medium text-ink hover:text-primary"
                        >
                          {entry.player.last_name}, {entry.player.first_name}
                        </Link>
                        {entry.roster_type === "tournament_only" && (
                          <span className="ml-2">
                            <Badge tone="warning">Tournament</Badge>
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted">
                        {entry.jersey_number ?? entry.player.jersey_number_preference ?? "—"}
                      </TableCell>
                      <TableCell className="text-muted">
                        {[entry.player.primary_position, entry.player.secondary_position]
                          .filter(Boolean)
                          .join(" / ") || "—"}
                      </TableCell>
                      <TableCell className="text-muted">
                        {entry.guardians[0]
                          ? `${entry.guardians[0].first_name} ${entry.guardians[0].last_name}`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        {entry.guardians[0]?.phone ? (
                          <a
                            href={`tel:${entry.guardians[0].phone.replace(/\D/g, "")}`}
                            className="font-semibold text-primary hover:underline"
                          >
                            {formatPhone(entry.guardians[0].phone)}
                          </a>
                        ) : (
                          <span className="text-xs text-muted">
                            {entry.guardians[0]?.email ?? "—"}
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </DataTable>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <h2 className="mb-2 text-lg font-bold text-ink">Schedule</h2>
            {upcoming.length === 0 ? (
              <p className="text-sm text-muted">Nothing scheduled for this team yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.slice(0, 8).map((event) => (
                  <li key={event.id} className="py-2.5">
                    <Link
                      href={`/events/${event.id}`}
                      className="text-sm font-semibold text-ink hover:text-primary"
                    >
                      {event.title}
                    </Link>
                    <p className="text-xs text-muted">
                      {formatDate(event.event_date, "medium")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-2 text-lg font-bold text-ink">Coaching staff</h2>
            {coaches.length === 0 ? (
              <p className="text-sm text-muted">No coaches assigned.</p>
            ) : (
              <ul className="divide-y divide-border">
                {coaches.map((coach) => (
                  <li key={coach.id} className="py-2">
                    <p className="font-semibold text-ink">
                      {coach.first_name} {coach.last_name}
                    </p>
                    <p className="text-xs text-muted">
                      {coach.is_head ? "Head coach" : "Assistant coach"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
