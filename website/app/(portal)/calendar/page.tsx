import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { CalendarLegend, MonthCalendar } from "@/components/portal/MonthCalendar";
import { EventRsvpRow } from "@/components/portal/EventRsvpRow";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireProfile } from "@/lib/auth";
import { listEvents, listUpcomingForMyPlayers } from "@/lib/events";
import { isStaffRole } from "@/lib/permissions";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Calendar" };

/**
 * §10 Calendar — organization, team, parent, and coach calendars are all the
 * same page: RLS already narrows the event list to what this account may see,
 * so a parent's "parent calendar" and an admin's "organization calendar" are
 * the same code with different visibility.
 *
 * Monthly grid on desktop, agenda list on mobile (§22).
 */
export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const params = await searchParams;
  const profile = await requireProfile();

  const now = new Date();
  const year = Number.parseInt(params.year ?? "") || now.getFullYear();
  const month = Number.parseInt(params.month ?? "") || now.getMonth() + 1;

  // Pad the range by a day either side so timezone edges never clip an event.
  const from = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(year, month, 0).getDate();
  const to = `${year}-${String(month).padStart(2, "0")}-${lastDay}`;

  const [events, myUpcoming] = await Promise.all([
    listEvents({ from, to, includeCancelled: true }),
    listUpcomingForMyPlayers(20),
  ]);

  const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };

  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Agenda entries for this month, used as the mobile view.
  const agenda = events
    .slice()
    .sort((a, b) => a.event_date.localeCompare(b.event_date));

  return (
    <>
      <PageHeader
        title="Calendar"
        description="Practices, games, tournaments, and organization events."
        actions={
          <>
            <Button href="/account/calendar-sync" variant="ghost" size="sm">
              Sync to Google / Apple
            </Button>
            {isStaffRole(profile.role) && (
              <Button href="/admin/events/new" size="sm">
                New event
              </Button>
            )}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link
            href={`/calendar?year=${prev.year}&month=${prev.month}`}
            aria-label="Previous month"
            className="rounded-md border border-border px-3 py-2 text-sm font-semibold hover:border-primary hover:text-primary"
          >
            ‹
          </Link>
          <h2 className="min-w-40 text-center text-lg font-bold text-ink">{monthLabel}</h2>
          <Link
            href={`/calendar?year=${next.year}&month=${next.month}`}
            aria-label="Next month"
            className="rounded-md border border-border px-3 py-2 text-sm font-semibold hover:border-primary hover:text-primary"
          >
            ›
          </Link>
          <Link
            href="/calendar"
            className="ml-1 text-sm font-semibold text-primary hover:underline"
          >
            Today
          </Link>
        </div>

        <CalendarLegend />
      </div>

      <MonthCalendar year={year} month={month} events={events} />

      {/* Mobile agenda — the month grid is hidden below `sm` */}
      <div className="sm:hidden">
        {agenda.length === 0 ? (
          <EmptyState
            title={`Nothing scheduled in ${monthLabel}`}
            description="Use the arrows above to look at another month."
          />
        ) : (
          <Card>
            <ul className="divide-y divide-border">
              {agenda.map((event) => (
                <li key={event.id} className="py-3">
                  <Link
                    href={`/events/${event.id}`}
                    className="font-semibold text-ink hover:text-primary"
                  >
                    {event.title}
                  </Link>
                  <p className="text-sm text-muted">
                    {formatDate(event.event_date, "medium")}
                    {event.location_name && ` · ${event.location_name}`}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {/* §11 Anything still awaiting an answer, with quick RSVP */}
      {myUpcoming.length > 0 && (
        <Card className="mt-6">
          <h2 className="mb-2 text-lg font-bold text-ink">Your upcoming events</h2>
          <div>
            {myUpcoming.map((row) => (
              <EventRsvpRow
                key={`${row.event.id}:${row.player_id}`}
                event={row.event}
                playerId={row.player_id}
                playerName={row.player_name}
                status={row.status}
              />
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
