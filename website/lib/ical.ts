import type { OrgEvent } from "@/lib/types";

/**
 * ICAL — requirements §10 "Sync with Google Calendar" / "Sync with Apple
 * Calendar".
 *
 * Both products subscribe to a webcal/ICS feed URL, so one RFC 5545 document
 * satisfies both without touching either vendor's API. Each user's feed lives
 * at /api/calendar/<token>.ics, where the token is the private value in
 * `calendar_tokens` — the calendar app cannot send cookies, so the secret in
 * the URL is what authenticates the request.
 */

const CRLF = "\r\n";

/** Escape per RFC 5545: backslash, semicolon, comma, and newlines. */
function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Long lines must be folded at 75 octets with a leading space on continuations,
 * or strict parsers (Apple's included) reject the file.
 */
function foldLine(line: string): string {
  if (line.length <= 75) return line;

  const chunks: string[] = [line.slice(0, 75)];
  let rest = line.slice(75);
  while (rest.length > 74) {
    chunks.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  if (rest.length > 0) chunks.push(` ${rest}`);
  return chunks.join(CRLF);
}

/** "2026-08-14" + "18:30:00" → "20260814T183000" (floating local time). */
function toIcsDateTime(date: string, time: string | null): string {
  const day = date.replace(/-/g, "");
  if (!time) return day;
  const [hours = "00", minutes = "00", seconds = "00"] = time.split(":");
  return `${day}T${hours}${minutes}${seconds}`;
}

function toIcsUtcStamp(value: string): string {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Add an hour to a start time so timed events have a sensible default end. */
function defaultEnd(time: string): string {
  const [hours = "0", minutes = "00", seconds = "00"] = time.split(":");
  const end = (Number.parseInt(hours, 10) + 1) % 24;
  return `${String(end).padStart(2, "0")}:${minutes}:${seconds}`;
}

export type IcalOptions = {
  calendarName: string;
  /** Site origin, used to build a stable UID domain and event links. */
  siteUrl: string;
};

export function buildCalendar(events: OrgEvent[], options: IcalOptions): string {
  const host = options.siteUrl.replace(/^https?:\/\//, "") || "bombsquad.local";

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bomb Squad Baseball//Team Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(options.calendarName)}`,
    // Tells Google/Apple how often to re-poll the feed.
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];

  for (const event of events) {
    const start = toIcsDateTime(event.event_date, event.start_time);
    const end = event.start_time
      ? toIcsDateTime(event.event_date, event.end_time ?? defaultEnd(event.start_time))
      : null;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${event.id}@${host}`);
    lines.push(`DTSTAMP:${toIcsUtcStamp(event.updated_at ?? event.created_at)}`);

    if (event.start_time) {
      lines.push(`DTSTART:${start}`);
      if (end) lines.push(`DTEND:${end}`);
    } else {
      // All-day events use a DATE value and an exclusive end date.
      const next = new Date(event.event_date);
      next.setDate(next.getDate() + 1);
      lines.push(`DTSTART;VALUE=DATE:${start}`);
      lines.push(`DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, "")}`);
    }

    lines.push(
      `SUMMARY:${escapeText(event.cancelled ? `CANCELLED — ${event.title}` : event.title)}`,
    );

    const description = [
      event.description,
      event.arrival_time ? `Arrival time: ${event.arrival_time.slice(0, 5)}` : null,
      event.uniform ? `Uniform: ${event.uniform}` : null,
      event.notes,
      `${options.siteUrl}/events/${event.id}`,
    ]
      .filter(Boolean)
      .join("\n");

    if (description) lines.push(`DESCRIPTION:${escapeText(description)}`);

    const location = [event.location_name, event.location_address]
      .filter(Boolean)
      .join(", ");
    if (location) lines.push(`LOCATION:${escapeText(location)}`);

    lines.push(`URL:${options.siteUrl}/events/${event.id}`);
    lines.push(`STATUS:${event.cancelled ? "CANCELLED" : "CONFIRMED"}`);
    lines.push(`CATEGORIES:${event.type.toUpperCase()}`);
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");

  return lines.map(foldLine).join(CRLF) + CRLF;
}
