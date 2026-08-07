import "server-only";

import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/format";
import type { Player, Profile, RosterType, Team } from "@/lib/types";

/**
 * TEAMS — requirements §4 (Team Management) and the assignment half of §3.
 *
 * Archiving rather than deleting is deliberate: a team's events, attendance
 * history, and payments must survive the end of a season. `archived` hides it
 * from pickers while keeping every historical row intact.
 */

export type TeamWithCounts = Team & {
  player_count: number;
  coach_count: number;
};

export type RosterEntry = {
  player: Player;
  roster_type: RosterType;
  jersey_number: string | null;
  guardians: Pick<Profile, "id" | "first_name" | "last_name" | "email" | "phone">[];
};

export async function listTeams(
  options: { includeArchived?: boolean } = {},
): Promise<TeamWithCounts[]> {
  const supabase = await createClient();

  let query = supabase
    .from("teams")
    .select("*, team_players ( player_id ), team_coaches ( profile_id )")
    .order("name");

  if (!options.includeArchived) query = query.eq("archived", false);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load teams: ${error.message}`);

  type Row = Team & {
    team_players: { player_id: string }[];
    team_coaches: { profile_id: string }[];
  };

  return (data as unknown as Row[]).map((row) => {
    const { team_players, team_coaches, ...team } = row;
    return {
      ...team,
      player_count: team_players.length,
      coach_count: team_coaches.length,
    };
  });
}

export async function getTeam(idOrSlug: string): Promise<Team | null> {
  const supabase = await createClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(idOrSlug);

  const { data } = await supabase
    .from("teams")
    .select("*")
    .eq(isUuid ? "id" : "slug", idOrSlug)
    .maybeSingle();

  return data ?? null;
}

/** §4 View team rosters — with guardian contact info for the coach dashboard. */
export async function getRoster(teamId: string): Promise<RosterEntry[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("team_players")
    .select(
      `roster_type, jersey_number,
       players ( *, player_guardians ( profiles ( id, first_name, last_name, email, phone ) ) )`,
    )
    .eq("team_id", teamId);

  if (error) throw new Error(`Failed to load roster: ${error.message}`);

  type Row = {
    roster_type: RosterType;
    jersey_number: string | null;
    players:
      | (Player & {
          player_guardians: {
            profiles: Pick<Profile, "id" | "first_name" | "last_name" | "email" | "phone"> | null;
          }[];
        })
      | null;
  };

  return (data as unknown as Row[])
    .filter((row) => row.players)
    .map((row) => {
      const { player_guardians, ...player } = row.players!;
      return {
        player,
        roster_type: row.roster_type,
        jersey_number: row.jersey_number,
        guardians: player_guardians
          .map((pg) => pg.profiles)
          .filter(Boolean) as RosterEntry["guardians"],
      };
    })
    .sort((a, b) => a.player.last_name.localeCompare(b.player.last_name));
}

export async function getTeamCoaches(
  teamId: string,
): Promise<(Profile & { is_head: boolean })[]> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("team_coaches")
    .select("is_head, profiles ( * )")
    .eq("team_id", teamId);

  type Row = { is_head: boolean; profiles: Profile | null };

  return (data as unknown as Row[] | null ?? [])
    .filter((row) => row.profiles)
    .map((row) => ({ ...row.profiles!, is_head: row.is_head }))
    .sort((a, b) => Number(b.is_head) - Number(a.is_head));
}

/** Teams the signed-in coach is assigned to. */
export async function listMyCoachedTeams(): Promise<Team[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("team_coaches")
    .select("teams ( * )")
    .eq("profile_id", user.id);

  type Row = { teams: Team | null };
  return (data as unknown as Row[] | null ?? [])
    .map((row) => row.teams)
    .filter((team): team is Team => Boolean(team) && !team!.archived);
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createTeam(input: {
  name: string;
  age_division?: string | null;
  season?: string | null;
  description?: string | null;
}): Promise<Team> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("teams")
    .insert({ ...input, slug: await uniqueSlug(input.name) })
    .select()
    .single();

  if (error) throw new Error(`Failed to create team: ${error.message}`);
  return data;
}

export async function updateTeam(
  teamId: string,
  input: Partial<Pick<Team, "name" | "age_division" | "season" | "description" | "logo_url">>,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("teams").update(input).eq("id", teamId);
  if (error) throw new Error(`Failed to update team: ${error.message}`);
}

/** §4 Archive teams — reversible, and never destroys history. */
export async function setTeamArchived(
  teamId: string,
  archived: boolean,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("teams").update({ archived }).eq("id", teamId);
  if (error) throw new Error(`Failed to archive team: ${error.message}`);
}

/** §3 Assign a player to a team, or move them by assigning to a new one. */
export async function assignPlayerToTeam(
  playerId: string,
  teamId: string,
  options: { rosterType?: RosterType; jerseyNumber?: string | null } = {},
): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from("team_players").upsert({
    team_id: teamId,
    player_id: playerId,
    roster_type: options.rosterType ?? "full",
    jersey_number: options.jerseyNumber ?? null,
  });

  if (error) throw new Error(`Failed to assign player: ${error.message}`);
}

/** §3 Move a player between teams as a single operation. */
export async function movePlayerToTeam(
  playerId: string,
  fromTeamId: string,
  toTeamId: string,
  rosterType: RosterType = "full",
): Promise<void> {
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("team_players")
    .select("jersey_number")
    .eq("team_id", fromTeamId)
    .eq("player_id", playerId)
    .maybeSingle();

  await removePlayerFromTeam(playerId, fromTeamId);
  await assignPlayerToTeam(playerId, toTeamId, {
    rosterType,
    jerseyNumber: existing?.jersey_number ?? null,
  });
}

export async function removePlayerFromTeam(
  playerId: string,
  teamId: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("team_players")
    .delete()
    .eq("team_id", teamId)
    .eq("player_id", playerId);
  if (error) throw new Error(`Failed to remove player: ${error.message}`);
}

/** Bulk assignment — the admin roster screen assigns many at once. */
export async function assignPlayersToTeam(
  playerIds: string[],
  teamId: string,
  rosterType: RosterType = "full",
): Promise<void> {
  if (playerIds.length === 0) return;
  const supabase = await createClient();

  const { error } = await supabase.from("team_players").upsert(
    playerIds.map((player_id) => ({
      team_id: teamId,
      player_id,
      roster_type: rosterType,
    })),
  );

  if (error) throw new Error(`Failed to assign players: ${error.message}`);
}

export async function assignCoach(
  teamId: string,
  profileId: string,
  isHead = false,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("team_coaches")
    .upsert({ team_id: teamId, profile_id: profileId, is_head: isHead });
  if (error) throw new Error(`Failed to assign coach: ${error.message}`);
}

export async function removeCoach(
  teamId: string,
  profileId: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("team_coaches")
    .delete()
    .eq("team_id", teamId)
    .eq("profile_id", profileId);
  if (error) throw new Error(`Failed to remove coach: ${error.message}`);
}

/** Slugs are used in URLs, so they must be unique even for repeated names. */
async function uniqueSlug(name: string): Promise<string> {
  const supabase = await createClient();
  const base = slugify(name) || "team";

  const { data } = await supabase
    .from("teams")
    .select("slug")
    .like("slug", `${base}%`);

  const taken = new Set((data ?? []).map((row) => row.slug));
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}
