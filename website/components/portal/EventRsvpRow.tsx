import Link from "next/link";
import { rsvp } from "@/app/(portal)/calendar/actions";
import { Badge } from "@/components/ui/Badge";
import { formatDate, formatTime } from "@/lib/format";
import { ATTENDANCE_LABELS, EVENT_TYPE_LABELS } from "@/lib/types";
import type { AttendanceStatus, OrgEvent } from "@/lib/types";

/**
 * §22 "Quick RSVP" — one tap to answer from the dashboard, without opening the
 * event. Each button is its own submit on a shared form, so the whole control
 * works as plain HTML with no client JavaScript.
 */

const OPTIONS: { status: AttendanceStatus; short: string }[] = [
  { status: "attending", short: "In" },
  { status: "late", short: "Late" },
  { status: "unsure", short: "Maybe" },
  { status: "not_attending", short: "Out" },
];

const TONES: Record<AttendanceStatus, "success" | "warning" | "info" | "danger"> = {
  attending: "success",
  late: "warning",
  unsure: "info",
  not_attending: "danger",
};

export function EventRsvpRow({
  event,
  playerId,
  playerName,
  status,
  showPlayerName = true,
}: {
  event: OrgEvent;
  playerId: string;
  playerName: string;
  status: AttendanceStatus | null;
  showPlayerName?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-border py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/events/${event.id}`}
            className="font-semibold text-ink hover:text-primary"
          >
            {event.title}
          </Link>
          <Badge tone="neutral">{EVENT_TYPE_LABELS[event.type]}</Badge>
          {event.cancelled && <Badge tone="danger">Cancelled</Badge>}
        </div>

        <p className="mt-1 text-sm text-muted">
          {formatDate(event.event_date, "medium")}
          {event.start_time && ` · ${formatTime(event.start_time)}`}
          {event.arrival_time && ` · arrive ${formatTime(event.arrival_time)}`}
          {event.location_name && ` · ${event.location_name}`}
        </p>

        {showPlayerName && (
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-muted">
            {playerName}
          </p>
        )}
      </div>

      {event.rsvp_required && !event.cancelled ? (
        <form action={rsvp} className="flex shrink-0 flex-wrap gap-1.5">
          <input type="hidden" name="event_id" value={event.id} />
          <input type="hidden" name="player_id" value={playerId} />

          {OPTIONS.map((option) => {
            const selected = status === option.status;
            return (
              <button
                key={option.status}
                type="submit"
                name="status"
                value={option.status}
                aria-pressed={selected}
                title={ATTENDANCE_LABELS[option.status]}
                className={`min-w-14 rounded-md border px-3 py-2 text-xs font-bold transition-colors ${
                  selected
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-muted hover:border-primary hover:text-primary"
                }`}
              >
                {option.short}
              </button>
            );
          })}
        </form>
      ) : status ? (
        <Badge tone={TONES[status]}>{ATTENDANCE_LABELS[status]}</Badge>
      ) : null}
    </div>
  );
}
