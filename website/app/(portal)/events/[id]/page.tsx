import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { EventRsvpRow } from "@/components/portal/EventRsvpRow";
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
import { cancelEvent, cancelSeries } from "@/app/(portal)/admin/actions";
import { requireProfile } from "@/lib/auth";
import { getEvent } from "@/lib/events";
import { getEventAttendance, summarize } from "@/lib/attendance";
import { listMyPlayers } from "@/lib/players";
import { isStaffRole } from "@/lib/permissions";
import { formatDate, formatFileSize, formatTime } from "@/lib/format";
import {
  ATTENDANCE_LABELS,
  EVENT_TYPE_LABELS,
  type AttendanceStatus,
} from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const event = await getEvent(id);
  return { title: event?.title ?? "Event" };
}

const TONES: Record<AttendanceStatus, "success" | "warning" | "info" | "danger"> = {
  attending: "success",
  late: "warning",
  unsure: "info",
  not_attending: "danger",
};

/** §9 Event detail, §11 attendance sheet for staff. */
export default async function EventPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await requireProfile();
  const event = await getEvent(id);
  if (!event) notFound();

  const staff = isStaffRole(profile.role);
  const [myPlayers, attendance] = await Promise.all([
    listMyPlayers(),
    staff ? getEventAttendance(id) : Promise.resolve([]),
  ]);

  const summary = staff ? summarize(attendance) : null;

  // Which of my players is this event actually for?
  const myRsvps = staff ? [] : await Promise.resolve(myPlayers);

  return (
    <>
      <PageHeader
        title={event.title}
        description={`${EVENT_TYPE_LABELS[event.type]} · ${formatDate(event.event_date, "full")}`}
        actions={
          staff ? (
            <>
              <Button href={`/admin/events/${event.id}/edit`} variant="ghost" size="sm">
                Edit
              </Button>
              <Button href={`/api/attendance/${event.id}/export`} size="sm">
                Export attendance
              </Button>
            </>
          ) : null
        }
      />

      {event.cancelled && (
        <div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          This event has been cancelled.
        </div>
      )}

      {event.series_id && (
        <p className="mb-6 text-sm text-muted">
          Part of a repeating series — each date has its own RSVPs.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="mb-3 text-lg font-bold text-ink">Details</h2>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              <Detail label="Date" value={formatDate(event.event_date, "full")} />
              <Detail
                label="Time"
                value={
                  event.start_time
                    ? `${formatTime(event.start_time)}${
                        event.end_time ? ` – ${formatTime(event.end_time)}` : ""
                      }`
                    : "All day"
                }
              />
              {event.arrival_time && (
                <Detail label="Arrival time" value={formatTime(event.arrival_time)} />
              )}
              {event.uniform && <Detail label="Uniform" value={event.uniform} />}
              {event.location_name && (
                <Detail label="Location" value={event.location_name} />
              )}
              {event.location_address && (
                <div>
                  <dt className="text-xs font-bold uppercase tracking-wide text-muted">
                    Address
                  </dt>
                  <dd className="mt-0.5 text-sm text-ink">
                    {event.location_address}
                    {/* §22 one-click maps */}
                    {event.maps_url && (
                      <a
                        href={event.maps_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 font-semibold text-primary hover:underline"
                      >
                        Directions
                      </a>
                    )}
                  </dd>
                </div>
              )}
            </dl>

            {event.description && (
              <div className="mt-5 border-t border-border pt-4">
                <p className="whitespace-pre-line text-sm text-ink">{event.description}</p>
              </div>
            )}

            {event.notes && (
              <div className="mt-4 rounded-md bg-surface-alt p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-muted">Notes</p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink">{event.notes}</p>
              </div>
            )}
          </Card>

          {/* §9 Attachments */}
          {event.attachments.length > 0 && (
            <Card>
              <h2 className="mb-3 text-lg font-bold text-ink">Attachments</h2>
              <ul className="divide-y divide-border">
                {event.attachments.map((attachment) => (
                  <li key={attachment.id} className="flex items-center justify-between py-2">
                    <span className="text-sm text-ink">{attachment.file_name}</span>
                    <span className="text-xs text-muted">
                      {formatFileSize(attachment.size_bytes)}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* §11 Staff attendance sheet */}
          {staff && (
            <Card>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">Attendance</h2>
                {summary && (
                  <div className="flex flex-wrap gap-1.5">
                    <Badge tone="success">{summary.attending} in</Badge>
                    <Badge tone="warning">{summary.late} late</Badge>
                    <Badge tone="info">{summary.unsure} maybe</Badge>
                    <Badge tone="danger">{summary.not_attending} out</Badge>
                    <Badge tone="neutral">{summary.no_response} no reply</Badge>
                  </div>
                )}
              </div>

              {attendance.length === 0 ? (
                <p className="text-sm text-muted">
                  No players are in this event&apos;s audience yet.
                </p>
              ) : (
                <DataTable>
                  <TableHead columns={["Player", "Team", "Response", "Note"]} />
                  <TableBody>
                    {attendance.map((row) => (
                      <TableRow key={row.player_id}>
                        <TableCell className="font-medium text-ink">
                          {row.last_name}, {row.first_name}
                        </TableCell>
                        <TableCell className="text-muted">{row.team_name ?? "—"}</TableCell>
                        <TableCell>
                          {row.status ? (
                            <Badge tone={TONES[row.status]}>
                              {ATTENDANCE_LABELS[row.status]}
                            </Badge>
                          ) : (
                            <Badge tone="neutral">No response</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-muted">{row.note ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </DataTable>
              )}
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {/* §11 Parent RSVP */}
          {!staff && event.rsvp_required && myRsvps.length > 0 && (
            <Card>
              <h2 className="mb-2 text-lg font-bold text-ink">Your RSVP</h2>
              <p className="mb-2 text-sm text-muted">
                Let the coaches know who is coming.
              </p>
              <div>
                {myRsvps.map((player) => (
                  <EventRsvpRow
                    key={player.id}
                    event={event}
                    playerId={player.id}
                    playerName={`${player.first_name} ${player.last_name}`}
                    status={null}
                  />
                ))}
              </div>
            </Card>
          )}

          {/* §9 staff controls — cancel/restore one date, or the rest of a series */}
          {staff && (
            <Card>
              <h2 className="mb-2 text-lg font-bold text-ink">Manage</h2>
              <div className="space-y-2">
                <form action={cancelEvent}>
                  <input type="hidden" name="event_id" value={event.id} />
                  <input
                    type="hidden"
                    name="cancelled"
                    value={event.cancelled ? "false" : "true"}
                  />
                  <Button type="submit" variant="ghost" size="sm">
                    {event.cancelled ? "Restore this event" : "Cancel this event"}
                  </Button>
                </form>

                {event.series_id && !event.cancelled && (
                  <form action={cancelSeries}>
                    <input type="hidden" name="event_id" value={event.id} />
                    <input type="hidden" name="series_id" value={event.series_id} />
                    <input type="hidden" name="from_date" value={event.event_date} />
                    <Button type="submit" variant="ghost" size="sm">
                      Cancel this + later dates in series
                    </Button>
                  </form>
                )}
              </div>
              <p className="mt-2 text-xs text-muted">
                Cancelled events stay on the calendar marked as cancelled.
              </p>
            </Card>
          )}

          <Card>
            <h2 className="mb-2 text-lg font-bold text-ink">Add to your calendar</h2>
            <p className="text-sm text-muted">
              Subscribe once and every Bomb Squad event appears in Google or Apple
              Calendar automatically.
            </p>
            <Link
              href="/account/calendar-sync"
              className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
            >
              Set up calendar sync
            </Link>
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
      <dd className="mt-0.5 text-sm text-ink">{value}</dd>
    </div>
  );
}
