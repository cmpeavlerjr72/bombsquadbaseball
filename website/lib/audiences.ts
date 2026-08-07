import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { AudienceSelection } from "@/lib/types";

/**
 * AUDIENCES — the shared targeting logic behind requirements §9 (send events
 * to…), §12 (announcements for…), §13 (admin can message…), and §14
 * (document visibility).
 *
 * All four features let staff pick the same set of targets: the whole
 * organization, one or more teams, custom groups, individual players, coaches,
 * or a single person. Rather than four near-identical implementations, they
 * all describe their audience as `AudienceSelection[]` and resolve it here.
 *
 * Resolution uses the service-role client because the whole point is to reach
 * people the sender may not be able to read individually. CALLERS MUST CHECK
 * PERMISSIONS FIRST — every one of them goes through `requirePermission`.
 */

export type Recipient = {
  profile_id: string;
  email: string;
  phone: string | null;
  first_name: string;
  last_name: string;
  email_notifications: boolean;
  sms_opt_in: boolean;
};

/**
 * Every player covered by an audience selection. Used to create attendance
 * rows for an event and to scope document requirements.
 */
export async function resolveAudiencePlayers(
  selections: AudienceSelection[],
): Promise<string[]> {
  if (selections.length === 0) return [];
  const supabase = createAdminClient();
  const playerIds = new Set<string>();

  const wantsEveryone = selections.some((s) => s.kind === "organization");
  if (wantsEveryone) {
    const { data } = await supabase
      .from("players")
      .select("id")
      .in("status", ["registered", "active"]);
    for (const row of data ?? []) playerIds.add(row.id);
    return [...playerIds];
  }

  const teamIds = selections.filter((s) => s.kind === "team").map((s) => s.team_id!);
  const groupIds = selections.filter((s) => s.kind === "group").map((s) => s.group_id!);
  const directPlayerIds = selections
    .filter((s) => s.kind === "player")
    .map((s) => s.player_id!);

  for (const id of directPlayerIds) playerIds.add(id);

  if (teamIds.length > 0) {
    const { data } = await supabase
      .from("team_players")
      .select("player_id")
      .in("team_id", teamIds);
    for (const row of data ?? []) playerIds.add(row.player_id);
  }

  if (groupIds.length > 0) {
    const { data } = await supabase
      .from("group_players")
      .select("player_id")
      .in("group_id", groupIds);
    for (const row of data ?? []) playerIds.add(row.player_id);
  }

  return [...playerIds];
}

/**
 * Every account that should be notified for an audience selection.
 *
 * A team selection reaches that team's coaches AND the guardians of every
 * player on the roster — which is what makes "message the 12U team" behave
 * the way a coach expects, and why recipients follow roster changes with no
 * extra bookkeeping (§13).
 */
export async function resolveAudienceRecipients(
  selections: AudienceSelection[],
): Promise<Recipient[]> {
  if (selections.length === 0) return [];
  const supabase = createAdminClient();
  const profileIds = new Set<string>();

  const wantsEveryone = selections.some((s) => s.kind === "organization");
  const wantsCoaches = selections.some((s) => s.kind === "coaches");

  if (wantsEveryone) {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .eq("archived", false);
    for (const row of data ?? []) profileIds.add(row.id);
  } else {
    if (wantsCoaches) {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .in("role", ["coach", "assistant_coach"])
        .eq("archived", false);
      for (const row of data ?? []) profileIds.add(row.id);
    }

    for (const selection of selections) {
      if (selection.kind === "profile" && selection.profile_id) {
        profileIds.add(selection.profile_id);
      }
    }

    const teamIds = selections.filter((s) => s.kind === "team").map((s) => s.team_id!);
    if (teamIds.length > 0) {
      const { data: coaches } = await supabase
        .from("team_coaches")
        .select("profile_id")
        .in("team_id", teamIds);
      for (const row of coaches ?? []) profileIds.add(row.profile_id);
    }

    // Guardians of every player the selection covers.
    const playerIds = await resolveAudiencePlayers(
      selections.filter((s) => s.kind !== "coaches" && s.kind !== "profile"),
    );
    if (playerIds.length > 0) {
      const { data: guardians } = await supabase
        .from("player_guardians")
        .select("profile_id")
        .in("player_id", playerIds);
      for (const row of guardians ?? []) profileIds.add(row.profile_id);
    }

    // Adults who belong to a selected group directly (Board Members,
    // Volunteers) rather than through a player.
    const groupIds = selections.filter((s) => s.kind === "group").map((s) => s.group_id!);
    if (groupIds.length > 0) {
      const { data } = await supabase
        .from("group_profiles")
        .select("profile_id")
        .in("group_id", groupIds);
      for (const row of data ?? []) profileIds.add(row.profile_id);
    }
  }

  if (profileIds.size === 0) return [];

  const { data } = await supabase
    .from("profiles")
    .select("id, email, phone, first_name, last_name, email_notifications, sms_opt_in")
    .in("id", [...profileIds])
    .eq("archived", false);

  return (data ?? []).map((row) => ({
    profile_id: row.id,
    email: row.email,
    phone: row.phone,
    first_name: row.first_name,
    last_name: row.last_name,
    email_notifications: row.email_notifications,
    sms_opt_in: row.sms_opt_in,
  }));
}

/** Recipients who accept email. */
export function emailable(recipients: Recipient[]) {
  return recipients
    .filter((r) => r.email_notifications && r.email)
    .map((r) => ({ email: r.email, profileId: r.profile_id }));
}

/** Recipients who have opted in to SMS and have a number on file. */
export function smsable(recipients: Recipient[]) {
  return recipients
    .filter((r) => r.sms_opt_in && r.phone)
    .map((r) => ({ phone: r.phone as string, profileId: r.profile_id }));
}

/**
 * Turn form-submitted audience fields into `AudienceSelection[]`.
 * The audience picker component posts arrays of ids under these names.
 */
export function parseAudienceForm(formData: FormData): AudienceSelection[] {
  const scope = String(formData.get("audience_scope") ?? "custom");

  if (scope === "organization") return [{ kind: "organization" }];
  if (scope === "coaches") return [{ kind: "coaches" }];

  const selections: AudienceSelection[] = [];

  for (const teamId of formData.getAll("audience_team_ids")) {
    if (teamId) selections.push({ kind: "team", team_id: String(teamId) });
  }
  for (const groupId of formData.getAll("audience_group_ids")) {
    if (groupId) selections.push({ kind: "group", group_id: String(groupId) });
  }
  for (const playerId of formData.getAll("audience_player_ids")) {
    if (playerId) selections.push({ kind: "player", player_id: String(playerId) });
  }
  for (const profileId of formData.getAll("audience_profile_ids")) {
    if (profileId) selections.push({ kind: "profile", profile_id: String(profileId) });
  }

  return selections;
}

/** Human-readable summary, e.g. "12U Fuse, Pitchers, and 2 families". */
export function describeAudience(
  selections: AudienceSelection[],
  lookup: { teams: Map<string, string>; groups: Map<string, string> },
): string {
  if (selections.some((s) => s.kind === "organization")) return "Entire organization";

  const parts: string[] = [];
  const teams = selections
    .filter((s) => s.kind === "team")
    .map((s) => lookup.teams.get(s.team_id!) ?? "team");
  const groups = selections
    .filter((s) => s.kind === "group")
    .map((s) => lookup.groups.get(s.group_id!) ?? "group");
  const players = selections.filter((s) => s.kind === "player").length;
  const people = selections.filter((s) => s.kind === "profile").length;

  if (selections.some((s) => s.kind === "coaches")) parts.push("All coaches");
  parts.push(...teams, ...groups);
  if (players > 0) parts.push(`${players} player${players === 1 ? "" : "s"}`);
  if (people > 0) parts.push(`${people} ${people === 1 ? "person" : "people"}`);

  return parts.length > 0 ? parts.join(", ") : "No recipients";
}
