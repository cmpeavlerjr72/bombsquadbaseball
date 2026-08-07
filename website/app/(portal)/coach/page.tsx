import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireStaff } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { listMyCoachedTeams, listTeams } from "@/lib/teams";
import { listUpcomingEvents } from "@/lib/events";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "My teams" };

/** §7 Coach Dashboard — entry point listing the teams this coach runs. */
export default async function CoachHomePage() {
  const profile = await requireStaff();

  // Admins coach nothing by default but still need to reach every team.
  const teams = isAdminRole(profile.role)
    ? await listTeams()
    : await listMyCoachedTeams();

  const events = await listUpcomingEvents(6);

  return (
    <>
      <PageHeader
        title="My teams"
        description="Rosters, attendance, schedules, and player contact information."
        actions={
          <Button href="/admin/events/new" size="sm">
            New event
          </Button>
        }
      />

      {teams.length === 0 ? (
        <EmptyState
          title="You are not assigned to a team yet"
          description="An administrator assigns coaches to teams. Once assigned, your roster appears here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {teams.map((team) => (
            <Card key={team.id}>
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/coach/${team.slug}`}
                  className="text-lg font-bold text-ink hover:text-primary"
                >
                  {team.name}
                </Link>
                {team.age_division && <Badge tone="primary">{team.age_division}</Badge>}
              </div>
              {team.season && <p className="text-sm text-muted">{team.season}</p>}
              <Button href={`/coach/${team.slug}`} variant="ghost" size="sm" className="mt-4">
                Open team
              </Button>
            </Card>
          ))}
        </div>
      )}

      {events.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-3 text-lg font-bold text-ink">Upcoming events</h2>
          <ul className="divide-y divide-border">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <Link
                  href={`/events/${event.id}`}
                  className="font-semibold text-ink hover:text-primary"
                >
                  {event.title}
                </Link>
                <span className="text-sm text-muted">
                  {formatDate(event.event_date, "medium")}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
