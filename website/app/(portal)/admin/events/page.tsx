import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  DataTable,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { requirePermission } from "@/lib/auth";
import { listEvents } from "@/lib/events";
import { formatDate, formatTime } from "@/lib/format";
import { EVENT_TYPE_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "Events" };

/** §9 Event list for staff — everything scheduled, past and future. */
export default async function AdminEventsPage({
  searchParams,
}: {
  searchParams: Promise<{ past?: string; createdSeries?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("events.create");

  const createdSeries = Number(params.createdSeries ?? 0);

  const today = new Date().toISOString().slice(0, 10);
  const showPast = params.past === "1";

  const events = await listEvents(
    showPast ? { to: today, includeCancelled: true } : { from: today, includeCancelled: true },
  );

  const ordered = showPast ? [...events].reverse() : events;

  return (
    <>
      <PageHeader
        title={showPast ? "Past events" : "Upcoming events"}
        description="Practices, games, tournaments, and everything else on the calendar."
        actions={
          <>
            <Button
              href={showPast ? "/admin/events" : "/admin/events?past=1"}
              variant="ghost"
              size="sm"
            >
              {showPast ? "Upcoming" : "View past"}
            </Button>
            <Button href="/admin/events/new" size="sm">
              New event
            </Button>
          </>
        }
      />

      {createdSeries > 1 && (
        <Alert tone="success" className="mb-6">
          Repeating event created — {createdSeries} dates are now on the calendar.
        </Alert>
      )}

      {ordered.length === 0 ? (
        <EmptyState
          title={showPast ? "No past events" : "Nothing scheduled"}
          description="Create an event and choose which teams or groups it is for."
          action={<Button href="/admin/events/new">Create an event</Button>}
        />
      ) : (
        <DataTable>
          <TableHead columns={["Date", "Event", "Type", "Time", "Location", "RSVP"]} />
          <TableBody>
            {ordered.map((event) => (
              <TableRow key={event.id}>
                <TableCell className="whitespace-nowrap text-muted">
                  {formatDate(event.event_date, "medium")}
                </TableCell>
                <TableCell>
                  <Link
                    href={`/events/${event.id}`}
                    className="font-medium text-ink hover:text-primary"
                  >
                    {event.title}
                  </Link>
                  {event.cancelled && (
                    <span className="ml-2">
                      <Badge tone="danger">Cancelled</Badge>
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <Badge tone="neutral">{EVENT_TYPE_LABELS[event.type]}</Badge>
                </TableCell>
                <TableCell className="text-muted">
                  {event.start_time ? formatTime(event.start_time) : "All day"}
                </TableCell>
                <TableCell className="text-muted">
                  {event.location_name ?? "—"}
                </TableCell>
                <TableCell>
                  {event.rsvp_required ? (
                    <Badge tone="info">Required</Badge>
                  ) : (
                    <span className="text-xs text-muted">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </DataTable>
      )}
    </>
  );
}
