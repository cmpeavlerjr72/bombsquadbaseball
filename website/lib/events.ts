import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAudiencePlayers, resolveAudienceRecipients, emailable, smsable } from "@/lib/audiences";
import { sendBulkEmail } from "@/lib/notify/email";
import { sendBulkSms } from "@/lib/notify/sms";
import { formatDate, formatTime, parseDateOnly } from "@/lib/format";
import type {
  AttendanceStatus,
  AudienceSelection,
  EventAttachment,
  EventAudience,
  EventType,
  OrgEvent,
} from "@/lib/types";

/**
 * EVENTS — requirements §9 (Event Management) and §10 (Calendar).
 *
 * Visibility is handled entirely by RLS: `listEvents` returns what the caller
 * is allowed to see, which is already the org calendar for an admin, the team
 * calendar for a coach, and the parent calendar for a family. There is no
 * separate "which calendar am I looking at" code path — that was the whole
 * reason for modelling audiences in the database.
 */

export type EventFilters = {
  from?: string;
  to?: string;
  types?: EventType[];
  teamId?: string;
  includeCancelled?: boolean;
};

export type EventWithDetails = OrgEvent & {
  audiences: EventAudience[];
  attachments: EventAttachment[];
};

export async function listEvents(filters: EventFilters = {}): Promise<OrgEvent[]> {
  const supabase = await createClient();

  let query = supabase.from("events").select("*").order("event_date").order("start_time");

  if (filters.from) query = query.gte("event_date", filters.from);
  if (filters.to) query = query.lte("event_date", filters.to);
  if (filters.types?.length) query = query.in("type", filters.types);
  if (!filters.includeCancelled) query = query.eq("cancelled", false);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load events: ${error.message}`);

  if (!filters.teamId) return data ?? [];

  // Narrow to one team by checking the audience rows.
  const { data: audiences } = await supabase
    .from("event_audiences")
    .select("event_id")
    .eq("kind", "team")
    .eq("team_id", filters.teamId);

  const ids = new Set((audiences ?? []).map((a) => a.event_id));
  return (data ?? []).filter((event) => ids.has(event.id));
}

export async function getEvent(eventId: string): Promise<EventWithDetails | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("events")
    .select("*, event_audiences ( * ), event_attachments ( * )")
    .eq("id", eventId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load event: ${error.message}`);
  if (!data) return null;

  const row = data as unknown as OrgEvent & {
    event_audiences: EventAudience[];
    event_attachments: EventAttachment[];
  };

  const { event_audiences, event_attachments, ...event } = row;
  return { ...event, audiences: event_audiences, attachments: event_attachments };
}

/** Upcoming events, newest first, for dashboards. */
export async function listUpcomingEvents(limit = 5): Promise<OrgEvent[]> {
  const today = new Date().toISOString().slice(0, 10);
  const events = await listEvents({ from: today });
  return events.slice(0, limit);
}

/**
 * Upcoming events paired with each of the caller's players and that player's
 * current RSVP — this is what the parent dashboard's "attendance requests"
 * tile and the quick-RSVP control both render.
 */
export async function listUpcomingForMyPlayers(limit = 10): Promise<
  {
    event: OrgEvent;
    player_id: string;
    player_name: string;
    status: AttendanceStatus | null;
  }[]
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const today = new Date().toISOString().slice(0, 10);

  const [{ data: links }, events] = await Promise.all([
    supabase
      .from("player_guardians")
      .select("players ( id, first_name, last_name )")
      .eq("profile_id", user.id),
    listEvents({ from: today }),
  ]);

  type LinkRow = { players: { id: string; first_name: string; last_name: string } | null };
  const players = ((links as unknown as LinkRow[] | null) ?? [])
    .map((l) => l.players)
    .filter(Boolean) as { id: string; first_name: string; last_name: string }[];

  if (players.length === 0 || events.length === 0) return [];

  const { data: rsvps } = await supabase
    .from("attendance")
    .select("event_id, player_id, status")
    .in(
      "event_id",
      events.map((e) => e.id),
    );

  const rsvpMap = new Map(
    (rsvps ?? []).map((r) => [`${r.event_id}:${r.player_id}`, r.status]),
  );

  // Which players is each event actually for? Reuse the audience rows so a
  // parent with two kids on different teams sees the right pairing.
  const rows: {
    event: OrgEvent;
    player_id: string;
    player_name: string;
    status: AttendanceStatus | null;
  }[] = [];

  for (const event of events) {
    const eligible = await playersForEvent(event.id, players.map((p) => p.id));
    for (const player of players) {
      if (!eligible.has(player.id)) continue;
      rows.push({
        event,
        player_id: player.id,
        player_name: `${player.first_name} ${player.last_name}`,
        status: rsvpMap.get(`${event.id}:${player.id}`) ?? null,
      });
    }
  }

  return rows.slice(0, limit);
}

/**
 * Which of `candidateIds` fall inside an event's audience. Uses the admin
 * client because a parent cannot read team rosters, but the answer only ever
 * concerns players they already have access to.
 */
async function playersForEvent(
  eventId: string,
  candidateIds: string[],
): Promise<Set<string>> {
  if (candidateIds.length === 0) return new Set();
  const supabase = createAdminClient();

  const { data: audiences } = await supabase
    .from("event_audiences")
    .select("*")
    .eq("event_id", eventId);

  const selections: AudienceSelection[] = (audiences ?? []).map((a) => ({
    kind: a.kind,
    team_id: a.team_id,
    group_id: a.group_id,
    player_id: a.player_id,
    profile_id: a.profile_id,
  }));

  const all = await resolveAudiencePlayers(selections);
  const allSet = new Set(all);
  return new Set(candidateIds.filter((id) => allSet.has(id)));
}

/** Every player expected at an event — the coach's attendance sheet. */
export async function listEventRoster(eventId: string): Promise<
  { player_id: string; first_name: string; last_name: string; team_name: string | null }[]
> {
  const supabase = createAdminClient();

  const { data: audiences } = await supabase
    .from("event_audiences")
    .select("*")
    .eq("event_id", eventId);

  const selections: AudienceSelection[] = (audiences ?? []).map((a) => ({
    kind: a.kind,
    team_id: a.team_id,
    group_id: a.group_id,
    player_id: a.player_id,
    profile_id: a.profile_id,
  }));

  const playerIds = await resolveAudiencePlayers(selections);
  if (playerIds.length === 0) return [];

  const { data } = await supabase
    .from("players")
    .select("id, first_name, last_name, team_players ( teams ( name ) )")
    .in("id", playerIds)
    .order("last_name");

  type Row = {
    id: string;
    first_name: string;
    last_name: string;
    team_players: { teams: { name: string } | null }[];
  };

  return ((data as unknown as Row[] | null) ?? []).map((row) => ({
    player_id: row.id,
    first_name: row.first_name,
    last_name: row.last_name,
    team_name: row.team_players[0]?.teams?.name ?? null,
  }));
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export type EventInput = {
  type: EventType;
  title: string;
  description?: string | null;
  event_date: string;
  start_time?: string | null;
  end_time?: string | null;
  arrival_time?: string | null;
  location_name?: string | null;
  location_address?: string | null;
  maps_url?: string | null;
  notes?: string | null;
  uniform?: string | null;
  rsvp_required?: boolean;
};

export type RepeatFrequency = "daily" | "weekly" | "biweekly" | "monthly";

export type RecurrenceInput = {
  frequency: RepeatFrequency;
  /** Inclusive "YYYY-MM-DD" last date the series may reach. */
  until: string;
};

/** How each frequency reads in emails and notices. */
export const REPEAT_LABELS: Record<RepeatFrequency, string> = {
  daily: "daily",
  weekly: "weekly",
  biweekly: "every 2 weeks",
  monthly: "monthly",
};

/** A season of twice-a-week practices fits well inside this. */
const MAX_OCCURRENCES = 60;

/**
 * All the dates a recurrence covers, first date included, capped at
 * MAX_OCCURRENCES. Date-only strings throughout — same local-midnight rules
 * as parseDateOnly, so no timezone can shift an occurrence a day.
 */
export function expandRecurrence(
  startDate: string,
  recurrence: RecurrenceInput,
): string[] {
  const start = parseDateOnly(startDate);
  const until = parseDateOnly(recurrence.until);
  const dates: string[] = [];

  if (recurrence.frequency === "monthly") {
    // Same day-of-month each month. Months without that day (the 29th–31st)
    // are skipped rather than shifted so nothing lands on a surprise date.
    const day = start.getDate();
    for (let i = 0; dates.length < MAX_OCCURRENCES; i += 1) {
      const candidate = new Date(start.getFullYear(), start.getMonth() + i, day);
      if (candidate > until) break;
      if (candidate.getDate() !== day) continue; // rolled into the next month
      dates.push(toDateOnly(candidate));
    }
    return dates;
  }

  const stepDays =
    recurrence.frequency === "daily" ? 1 : recurrence.frequency === "weekly" ? 7 : 14;
  for (let i = 0; dates.length < MAX_OCCURRENCES; i += 1) {
    const candidate = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + i * stepDays,
    );
    if (candidate > until) break;
    dates.push(toDateOnly(candidate));
  }
  return dates;
}

/** Local-date inverse of parseDateOnly. */
function toDateOnly(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Create an event, attach its audience, and optionally notify.
 * §22 "one-click maps": if the organizer typed an address but no maps link,
 * generate one so every event has a tappable direction link on a phone.
 *
 * With `recurrence` set this creates the whole series in two inserts: one row
 * per occurrence sharing a series_id, then every audience row at once. Each
 * occurrence is an ordinary event afterwards — own RSVPs, own cancelled flag —
 * so the calendar and iCal feed need no series-awareness.
 */
export async function createEvent(
  input: EventInput,
  audiences: AudienceSelection[],
  options: {
    createdBy: string;
    notify?: boolean;
    recurrence?: RecurrenceInput;
  } = { createdBy: "" },
): Promise<OrgEvent> {
  const supabase = await createClient();

  const dates = options.recurrence
    ? expandRecurrence(input.event_date, options.recurrence)
    : [input.event_date];
  if (dates.length === 0) dates.push(input.event_date);

  const seriesId = dates.length > 1 ? crypto.randomUUID() : null;
  const shared = {
    ...input,
    maps_url: input.maps_url || autoMapsUrl(input.location_address),
    created_by: options.createdBy || null,
    series_id: seriesId,
  };

  const { data, error } = await supabase
    .from("events")
    .insert(dates.map((event_date) => ({ ...shared, event_date })))
    .select();

  if (error) throw new Error(`Failed to create event: ${error.message}`);

  const rows = (data ?? []) as OrgEvent[];
  const first = rows.find((row) => row.event_date === dates[0]) ?? rows[0];
  if (!first) throw new Error("Failed to create event: nothing was inserted");

  const audienceInsert = rows.flatMap((row) => audienceRows(row.id, audiences));
  if (audienceInsert.length > 0) {
    const { error: audienceError } = await supabase
      .from("event_audiences")
      .insert(audienceInsert);
    if (audienceError) {
      throw new Error(`Failed to set event audience: ${audienceError.message}`);
    }
  }

  if (options.notify) {
    // A series sends one email about the first date — not one per occurrence.
    const repeatLine =
      seriesId && options.recurrence
        ? `Repeats ${REPEAT_LABELS[options.recurrence.frequency]} through ${formatDate(
            options.recurrence.until,
            "full",
          )} (${dates.length} dates).`
        : undefined;
    await notifyEvent(first, audiences, "New event", repeatLine);
  }

  return first;
}

export async function updateEvent(
  eventId: string,
  input: Partial<EventInput>,
  audiences?: AudienceSelection[],
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase
    .from("events")
    .update({
      ...input,
      ...(input.location_address && !input.maps_url
        ? { maps_url: autoMapsUrl(input.location_address) }
        : {}),
    })
    .eq("id", eventId);

  if (error) throw new Error(`Failed to update event: ${error.message}`);

  if (audiences) await replaceEventAudiences(eventId, audiences);
}

export async function setEventCancelled(
  eventId: string,
  cancelled: boolean,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("events").update({ cancelled }).eq("id", eventId);
  if (error) throw new Error(`Failed to update event: ${error.message}`);
}

export async function deleteEvent(eventId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("events").delete().eq("id", eventId);
  if (error) throw new Error(`Failed to delete event: ${error.message}`);
}

/**
 * Cancel every occurrence of a series from a date forward. Past occurrences
 * are left alone — they already happened, and their attendance history stays.
 */
export async function cancelEventSeries(
  seriesId: string,
  fromDate: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("events")
    .update({ cancelled: true })
    .eq("series_id", seriesId)
    .gte("event_date", fromDate);
  if (error) throw new Error(`Failed to cancel series: ${error.message}`);
}

function audienceRows(eventId: string, audiences: AudienceSelection[]) {
  return audiences.map((a) => ({
    event_id: eventId,
    kind: a.kind,
    team_id: a.team_id ?? null,
    group_id: a.group_id ?? null,
    player_id: a.player_id ?? null,
    profile_id: a.profile_id ?? null,
  }));
}

async function replaceEventAudiences(
  eventId: string,
  audiences: AudienceSelection[],
): Promise<void> {
  const supabase = await createClient();

  await supabase.from("event_audiences").delete().eq("event_id", eventId);
  if (audiences.length === 0) return;

  const { error } = await supabase
    .from("event_audiences")
    .insert(audienceRows(eventId, audiences));

  if (error) throw new Error(`Failed to set event audience: ${error.message}`);
}

/** Email/SMS everyone in an event's audience. */
export async function notifyEvent(
  event: OrgEvent,
  audiences: AudienceSelection[],
  prefix = "Event update",
  extraLine?: string,
): Promise<void> {
  const recipients = await resolveAudienceRecipients(audiences);
  if (recipients.length === 0) return;

  const when = [
    formatDate(event.event_date, "full"),
    event.start_time ? `at ${formatTime(event.start_time)}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const lines = [
    `${event.title}`,
    "",
    when,
    event.arrival_time ? `Arrive by ${formatTime(event.arrival_time)}` : "",
    event.location_name ? `Location: ${event.location_name}` : "",
    event.location_address ?? "",
    event.uniform ? `Uniform: ${event.uniform}` : "",
    event.description ?? "",
    extraLine ?? "",
    "",
    event.rsvp_required ? "Please RSVP from your dashboard." : "",
  ].filter(Boolean);

  const subject = `${prefix}: ${event.title}`;
  await sendBulkEmail(emailable(recipients), subject, lines.join("\n"));
}

export async function notifyEventBySms(
  event: OrgEvent,
  audiences: AudienceSelection[],
): Promise<void> {
  const recipients = await resolveAudienceRecipients(audiences);
  const body = `${event.title} — ${formatDate(event.event_date, "medium")}${
    event.start_time ? ` ${formatTime(event.start_time)}` : ""
  }${event.location_name ? ` @ ${event.location_name}` : ""}`;
  await sendBulkSms(smsable(recipients), body);
}

/** §9 Google Maps link, generated from a typed address when none was given. */
export function autoMapsUrl(address: string | null | undefined): string | null {
  if (!address) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
