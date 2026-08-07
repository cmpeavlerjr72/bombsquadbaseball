import "server-only";

import { createClient } from "@/lib/supabase/server";
import { listPlayers } from "@/lib/players";
import { listTeams, getRoster } from "@/lib/teams";
import { listAllCharges } from "@/lib/payments";
import { listRegistrations } from "@/lib/registration";
import { formatDate, formatMoney, formatPhone } from "@/lib/format";
import { PLAYER_STATUS_LABELS, REGISTRATION_STATUS_LABELS } from "@/lib/types";

/**
 * REPORTS — requirements §20.
 *
 * Six named reports, each rendered as a table on screen and downloadable as
 * CSV from the same data. Every report goes through `buildReport` so the
 * on-screen table and the exported file can never drift apart.
 */

export type ReportKey =
  | "player_roster"
  | "attendance"
  | "payments"
  | "team_lists"
  | "registration_status"
  | "outstanding_balances";

export type Report = {
  key: ReportKey;
  title: string;
  description: string;
  columns: string[];
  rows: string[][];
};

export const REPORTS: { key: ReportKey; title: string; description: string }[] = [
  {
    key: "player_roster",
    title: "Player Roster",
    description: "Every player with division, status, team, and guardian contact.",
  },
  {
    key: "attendance",
    title: "Attendance",
    description: "Response rate per player across all events they were invited to.",
  },
  {
    key: "payments",
    title: "Payments",
    description: "Every charge raised, with how much has been collected.",
  },
  {
    key: "team_lists",
    title: "Team Lists",
    description: "Each team with its roster count, coaches, and division.",
  },
  {
    key: "registration_status",
    title: "Registration Status",
    description: "Submitted, approved, waitlisted, and rejected registrations.",
  },
  {
    key: "outstanding_balances",
    title: "Outstanding Balances",
    description: "Families with money still owed, largest first.",
  },
];

export async function buildReport(key: ReportKey): Promise<Report> {
  const meta = REPORTS.find((r) => r.key === key)!;

  switch (key) {
    case "player_roster":
      return { ...meta, ...(await playerRoster()) };
    case "attendance":
      return { ...meta, ...(await attendanceReport()) };
    case "payments":
      return { ...meta, ...(await paymentsReport()) };
    case "team_lists":
      return { ...meta, ...(await teamLists()) };
    case "registration_status":
      return { ...meta, ...(await registrationStatus()) };
    case "outstanding_balances":
      return { ...meta, ...(await outstandingBalances()) };
  }
}

async function playerRoster() {
  const players = await listPlayers();
  return {
    columns: [
      "Last Name",
      "First Name",
      "Division",
      "Date of Birth",
      "Status",
      "Teams",
      "Primary Guardian",
      "Guardian Email",
      "Guardian Phone",
    ],
    rows: players.map((player) => {
      const guardian = player.guardians[0];
      return [
        player.last_name,
        player.first_name,
        player.age_division ?? "",
        formatDate(player.date_of_birth, "short"),
        PLAYER_STATUS_LABELS[player.status],
        player.teams.map((t) => t.name).join("; "),
        guardian ? `${guardian.first_name} ${guardian.last_name}` : "",
        guardian?.email ?? "",
        formatPhone(guardian?.phone),
      ];
    }),
  };
}

async function attendanceReport() {
  const supabase = await createClient();

  const { data } = await supabase
    .from("attendance")
    .select("status, players ( first_name, last_name )");

  type Row = {
    status: string;
    players: { first_name: string; last_name: string } | null;
  };

  const tally = new Map<
    string,
    { attending: number; late: number; not_attending: number; unsure: number }
  >();

  for (const row of ((data as unknown as Row[] | null) ?? [])) {
    if (!row.players) continue;
    const name = `${row.players.last_name}, ${row.players.first_name}`;
    const current =
      tally.get(name) ?? { attending: 0, late: 0, not_attending: 0, unsure: 0 };
    if (row.status in current) {
      current[row.status as keyof typeof current] += 1;
    }
    tally.set(name, current);
  }

  return {
    columns: ["Player", "Attending", "Late", "Not Attending", "Unsure", "Attendance Rate"],
    rows: [...tally.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, counts]) => {
        const total =
          counts.attending + counts.late + counts.not_attending + counts.unsure;
        const present = counts.attending + counts.late;
        const rate = total === 0 ? "" : `${Math.round((present / total) * 100)}%`;
        return [
          name,
          String(counts.attending),
          String(counts.late),
          String(counts.not_attending),
          String(counts.unsure),
          rate,
        ];
      }),
  };
}

async function paymentsReport() {
  const charges = await listAllCharges();
  return {
    columns: ["Date", "Player", "Description", "Type", "Amount", "Collected", "Status"],
    rows: charges.map((charge) => [
      formatDate(charge.created_at, "short"),
      charge.player_name ?? "",
      charge.description,
      charge.type,
      formatMoney(charge.amount_cents),
      formatMoney(charge.paid_cents),
      charge.status,
    ]),
  };
}

async function teamLists() {
  const teams = await listTeams({ includeArchived: true });
  const rows: string[][] = [];

  for (const team of teams) {
    const roster = await getRoster(team.id);
    rows.push([
      team.name,
      team.age_division ?? "",
      team.season ?? "",
      String(roster.length),
      String(roster.filter((r) => r.roster_type === "tournament_only").length),
      team.archived ? "Archived" : "Active",
    ]);
  }

  return {
    columns: ["Team", "Division", "Season", "Players", "Tournament-only", "Status"],
    rows,
  };
}

async function registrationStatus() {
  const registrations = await listRegistrations();
  return {
    columns: ["Submitted", "Player", "Form", "Status", "Waitlist #", "Fee Paid"],
    rows: registrations.map((registration) => [
      formatDate(registration.created_at, "short"),
      `${registration.player.last_name}, ${registration.player.first_name}`,
      registration.form_name,
      REGISTRATION_STATUS_LABELS[registration.status],
      registration.waitlist_position ? String(registration.waitlist_position) : "",
      registration.paid ? "Yes" : "No",
    ]),
  };
}

async function outstandingBalances() {
  const supabase = await createClient();
  const charges = await listAllCharges({ status: "unpaid" });

  const byProfile = new Map<string, { total: number; count: number }>();
  for (const charge of charges) {
    const current = byProfile.get(charge.profile_id) ?? { total: 0, count: 0 };
    current.total += charge.amount_cents - charge.paid_cents;
    current.count += 1;
    byProfile.set(charge.profile_id, current);
  }

  const ids = [...byProfile.keys()];
  const { data: profiles } = ids.length
    ? await supabase
        .from("profiles")
        .select("id, first_name, last_name, email, phone")
        .in("id", ids)
    : { data: [] };

  const lookup = new Map((profiles ?? []).map((p) => [p.id, p]));

  return {
    columns: ["Family", "Email", "Phone", "Unpaid Charges", "Balance Due"],
    rows: [...byProfile.entries()]
      .sort(([, a], [, b]) => b.total - a.total)
      .map(([profileId, summary]) => {
        const profile = lookup.get(profileId);
        return [
          profile ? `${profile.last_name}, ${profile.first_name}` : "Unknown",
          profile?.email ?? "",
          formatPhone(profile?.phone),
          String(summary.count),
          formatMoney(summary.total),
        ];
      }),
  };
}

/** Render any report as CSV for the download endpoint. */
export function reportToCsv(report: Report): string {
  const escape = (value: string) =>
    /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

  return [
    report.columns.map(escape).join(","),
    ...report.rows.map((row) => row.map(escape).join(",")),
  ].join("\n");
}
