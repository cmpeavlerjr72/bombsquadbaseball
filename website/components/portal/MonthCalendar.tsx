import Link from "next/link";
import { formatTime, parseDateOnly } from "@/lib/format";
import { EVENT_TYPE_LABELS, type EventType, type OrgEvent } from "@/lib/types";

/**
 * §10 Monthly calendar view.
 *
 * Rendered entirely on the server — a month grid is static once the data is
 * known, so there is no reason to ship a calendar library to the browser.
 * On narrow screens the grid becomes a scrollable agenda list instead, since a
 * 7-column month grid is unreadable on a phone.
 */

const TYPE_COLORS: Record<EventType, string> = {
  practice: "bg-sky-100 text-sky-800",
  game: "bg-primary/10 text-primary",
  tournament: "bg-amber-100 text-amber-900",
  meeting: "bg-slate-100 text-slate-700",
  clinic: "bg-violet-100 text-violet-800",
  fundraiser: "bg-emerald-100 text-emerald-800",
  camp: "bg-teal-100 text-teal-800",
  organization: "bg-neutral-100 text-neutral-700",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MonthCalendar({
  year,
  month,
  events,
}: {
  year: number;
  /** 1-12 */
  month: number;
  events: OrgEvent[];
}) {
  const first = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const leadingBlanks = first.getDay();

  const byDay = new Map<number, OrgEvent[]>();
  for (const event of events) {
    const date = parseDateOnly(event.event_date);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1) continue;
    const day = date.getDate();
    byDay.set(day, [...(byDay.get(day) ?? []), event]);
  }

  const cells: (number | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === year && today.getMonth() === month - 1;

  return (
    <div className="hidden overflow-hidden rounded-xl border border-border bg-surface sm:block">
      <div className="grid grid-cols-7 border-b border-border bg-surface-alt">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="px-2 py-2 text-center text-xs font-bold uppercase tracking-wide text-muted"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((day, index) => {
          const dayEvents = day ? byDay.get(day) ?? [] : [];
          const isToday = isCurrentMonth && day === today.getDate();

          return (
            <div
              key={index}
              className={`min-h-24 border-b border-r border-border p-1.5 last:border-r-0 ${
                day ? "" : "bg-surface-alt/40"
              }`}
            >
              {day && (
                <>
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday ? "bg-primary text-white" : "text-muted"
                    }`}
                  >
                    {day}
                  </span>

                  <div className="mt-1 space-y-1">
                    {dayEvents.slice(0, 3).map((event) => (
                      <Link
                        key={event.id}
                        href={`/events/${event.id}`}
                        title={`${event.title} — ${EVENT_TYPE_LABELS[event.type]}`}
                        className={`block truncate rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                          TYPE_COLORS[event.type]
                        } ${event.cancelled ? "line-through opacity-60" : ""}`}
                      >
                        {event.start_time && `${formatTime(event.start_time)} `}
                        {event.title}
                      </Link>
                    ))}
                    {dayEvents.length > 3 && (
                      <p className="px-1.5 text-[11px] font-semibold text-muted">
                        +{dayEvents.length - 3} more
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The legend that explains the colour coding above. */
export function CalendarLegend() {
  return (
    <div className="hidden flex-wrap gap-2 sm:flex">
      {(Object.keys(EVENT_TYPE_LABELS) as EventType[]).map((type) => (
        <span
          key={type}
          className={`rounded px-2 py-0.5 text-[11px] font-semibold ${TYPE_COLORS[type]}`}
        >
          {EVENT_TYPE_LABELS[type]}
        </span>
      ))}
    </div>
  );
}
