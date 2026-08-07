import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requirePermission } from "@/lib/auth";
import { listEvents } from "@/lib/events";
import { getEventAttendance, summarize } from "@/lib/attendance";
import { formatDate } from "@/lib/format";
import { EVENT_TYPE_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "Attendance" };

/** §11 Attendance overview across recent and upcoming events. */
export default async function CoachAttendancePage() {
  await requirePermission("attendance.view");

  // A window around today: enough history to chase no-shows, enough ahead to
  // see who has not answered yet.
  const from = new Date();
  from.setDate(from.getDate() - 30);
  const to = new Date();
  to.setDate(to.getDate() + 30);

  const events = await listEvents({
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  });

  const withSummaries = await Promise.all(
    events.map(async (event) => ({
      event,
      summary: summarize(await getEventAttendance(event.id)),
    })),
  );

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Who has answered, and who still needs chasing. Covers the last 30 days and the next 30."
      />

      {withSummaries.length === 0 ? (
        <EmptyState
          title="No events in this window"
          description="Attendance appears here once events are scheduled."
          action={<Button href="/admin/events/new">Create an event</Button>}
        />
      ) : (
        <div className="space-y-3">
          {withSummaries.map(({ event, summary }) => {
            const total =
              summary.attending +
              summary.late +
              summary.unsure +
              summary.not_attending +
              summary.no_response;

            return (
              <Card key={event.id}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/events/${event.id}`}
                        className="font-bold text-ink hover:text-primary"
                      >
                        {event.title}
                      </Link>
                      <Badge tone="neutral">{EVENT_TYPE_LABELS[event.type]}</Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-muted">
                      {formatDate(event.event_date, "medium")} · {total} invited
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="success">{summary.attending} in</Badge>
                    <Badge tone="warning">{summary.late} late</Badge>
                    <Badge tone="info">{summary.unsure} maybe</Badge>
                    <Badge tone="danger">{summary.not_attending} out</Badge>
                    {summary.no_response > 0 && (
                      <Badge tone="neutral">{summary.no_response} no reply</Badge>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
