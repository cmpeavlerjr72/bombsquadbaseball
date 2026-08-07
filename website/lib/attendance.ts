import "server-only";

import { createClient } from "@/lib/supabase/server";
import { listEventRoster } from "@/lib/events";
import { formatDate } from "@/lib/format";
import type { AttendanceStatus, OrgEvent } from "@/lib/types";

/**
 * ATTENDANCE — requirements §11.
 *
 * Parents answer attending / not attending / late / unsure for their own
 * players; coaches and admins view, export, and review history. One row per
 * (event, player), upserted so changing an answer is idempotent.
 */

export type AttendanceRow = {
  player_id: string;
  first_name: string;
  last_name: string;
  team_name: string | null;
  status: AttendanceStatus | null;
  note: string | null;
  responded_at: string | null;
};

export type AttendanceSummary = Record<AttendanceStatus | "no_response", number>;

/** §11 Parents respond. RLS refuses this for anyone else's player. */
export async function setAttendance(
  eventId: string,
  playerId: string,
  status: AttendanceStatus,
  note?: string | null,
): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error } = await supabase.from("attendance").upsert(
    {
      event_id: eventId,
      player_id: playerId,
      status,
      note: note ?? null,
      responded_by: user?.id ?? null,
      responded_at: new Date().toISOString(),
    },
    { onConflict: "event_id,player_id" },
  );

  if (error) throw new Error(`Failed to save RSVP: ${error.message}`);
}

/** The full attendance sheet for an event: everyone invited, answered or not. */
export async function getEventAttendance(eventId: string): Promise<AttendanceRow[]> {
  const supabase = await createClient();

  const [roster, { data: responses }] = await Promise.all([
    listEventRoster(eventId),
    supabase
      .from("attendance")
      .select("player_id, status, note, responded_at")
      .eq("event_id", eventId),
  ]);

  const byPlayer = new Map(
    (responses ?? []).map((r) => [r.player_id, r]),
  );

  return roster.map((entry) => {
    const response = byPlayer.get(entry.player_id);
    return {
      player_id: entry.player_id,
      first_name: entry.first_name,
      last_name: entry.last_name,
      team_name: entry.team_name,
      status: response?.status ?? null,
      note: response?.note ?? null,
      responded_at: response?.responded_at ?? null,
    };
  });
}

export function summarize(rows: AttendanceRow[]): AttendanceSummary {
  const summary: AttendanceSummary = {
    attending: 0,
    not_attending: 0,
    late: 0,
    unsure: 0,
    no_response: 0,
  };
  for (const row of rows) {
    if (row.status) summary[row.status] += 1;
    else summary.no_response += 1;
  }
  return summary;
}

/** §11 Track attendance history — one player across every event they were on. */
export async function getPlayerAttendanceHistory(playerId: string): Promise<
  { event: OrgEvent; status: AttendanceStatus | null; note: string | null }[]
> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("attendance")
    .select("status, note, events ( * )")
    .eq("player_id", playerId)
    .order("responded_at", { ascending: false });

  if (error) throw new Error(`Failed to load attendance history: ${error.message}`);

  type Row = { status: AttendanceStatus; note: string | null; events: OrgEvent | null };

  return ((data as unknown as Row[] | null) ?? [])
    .filter((row) => row.events)
    .map((row) => ({ event: row.events!, status: row.status, note: row.note }));
}

/** Attendance rate for a player, for the coach dashboard and reports. */
export function attendanceRate(
  history: { status: AttendanceStatus | null }[],
): number | null {
  const answered = history.filter((h) => h.status);
  if (answered.length === 0) return null;
  const present = answered.filter(
    (h) => h.status === "attending" || h.status === "late",
  ).length;
  return Math.round((present / answered.length) * 100);
}

/** §11 Export attendance. Returns CSV text the route handler streams as a file. */
export function attendanceToCsv(event: OrgEvent, rows: AttendanceRow[]): string {
  const header = [
    "Last Name",
    "First Name",
    "Team",
    "Status",
    "Note",
    "Responded At",
  ];

  const escape = (value: string | null) => {
    const text = value ?? "";
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const lines = [
    `# ${event.title} — ${formatDate(event.event_date, "long")}`,
    header.join(","),
    ...rows.map((row) =>
      [
        escape(row.last_name),
        escape(row.first_name),
        escape(row.team_name),
        escape(row.status ?? "No response"),
        escape(row.note),
        escape(row.responded_at ? new Date(row.responded_at).toLocaleString("en-US") : ""),
      ].join(","),
    ),
  ];

  return lines.join("\n");
}
