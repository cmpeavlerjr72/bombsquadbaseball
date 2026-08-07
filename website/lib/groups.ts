import "server-only";

import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/format";
import type { Group, Player, Profile } from "@/lib/types";

/**
 * GROUPS — requirements §5 (Custom Groups).
 *
 * "Ability to create unlimited custom groups" covering both players (Pitchers,
 * Catchers, Prospects) and adults (Coaches, Board Members, Volunteers, and
 * fundraising committees), with members belonging to many groups at once.
 * Hence two membership tables rather than one polymorphic table — it keeps the
 * foreign keys real and the queries simple.
 */

export type GroupWithCounts = Group & {
  player_count: number;
  profile_count: number;
};

export async function listGroups(
  options: { includeArchived?: boolean } = {},
): Promise<GroupWithCounts[]> {
  const supabase = await createClient();

  let query = supabase
    .from("groups")
    .select("*, group_players ( player_id ), group_profiles ( profile_id )")
    .order("name");

  if (!options.includeArchived) query = query.eq("archived", false);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load groups: ${error.message}`);

  type Row = Group & {
    group_players: { player_id: string }[];
    group_profiles: { profile_id: string }[];
  };

  return (data as unknown as Row[]).map((row) => {
    const { group_players, group_profiles, ...group } = row;
    return {
      ...group,
      player_count: group_players.length,
      profile_count: group_profiles.length,
    };
  });
}

export async function getGroup(idOrSlug: string): Promise<Group | null> {
  const supabase = await createClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(idOrSlug);

  const { data } = await supabase
    .from("groups")
    .select("*")
    .eq(isUuid ? "id" : "slug", idOrSlug)
    .maybeSingle();

  return data ?? null;
}

export async function getGroupMembers(groupId: string): Promise<{
  players: Player[];
  profiles: Profile[];
}> {
  const supabase = await createClient();

  const [{ data: playerRows }, { data: profileRows }] = await Promise.all([
    supabase.from("group_players").select("players ( * )").eq("group_id", groupId),
    supabase.from("group_profiles").select("profiles ( * )").eq("group_id", groupId),
  ]);

  const players = ((playerRows as unknown as { players: Player | null }[] | null) ?? [])
    .map((row) => row.players)
    .filter((p): p is Player => Boolean(p))
    .sort((a, b) => a.last_name.localeCompare(b.last_name));

  const profiles = ((profileRows as unknown as { profiles: Profile | null }[] | null) ?? [])
    .map((row) => row.profiles)
    .filter((p): p is Profile => Boolean(p))
    .sort((a, b) => a.last_name.localeCompare(b.last_name));

  return { players, profiles };
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createGroup(input: {
  name: string;
  description?: string | null;
}): Promise<Group> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("groups")
    .insert({ ...input, slug: await uniqueSlug(input.name) })
    .select()
    .single();

  if (error) throw new Error(`Failed to create group: ${error.message}`);
  return data;
}

export async function updateGroup(
  groupId: string,
  input: Partial<Pick<Group, "name" | "description">>,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("groups").update(input).eq("id", groupId);
  if (error) throw new Error(`Failed to update group: ${error.message}`);
}

export async function setGroupArchived(
  groupId: string,
  archived: boolean,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("groups").update({ archived }).eq("id", groupId);
  if (error) throw new Error(`Failed to archive group: ${error.message}`);
}

/**
 * Replace a group's player membership wholesale. The admin UI presents group
 * membership as a checklist, so a diff-free replace matches what the user did.
 */
export async function setGroupPlayers(
  groupId: string,
  playerIds: string[],
): Promise<void> {
  const supabase = await createClient();

  await supabase.from("group_players").delete().eq("group_id", groupId);

  if (playerIds.length > 0) {
    const { error } = await supabase
      .from("group_players")
      .insert(playerIds.map((player_id) => ({ group_id: groupId, player_id })));
    if (error) throw new Error(`Failed to update group members: ${error.message}`);
  }
}

export async function setGroupProfiles(
  groupId: string,
  profileIds: string[],
): Promise<void> {
  const supabase = await createClient();

  await supabase.from("group_profiles").delete().eq("group_id", groupId);

  if (profileIds.length > 0) {
    const { error } = await supabase
      .from("group_profiles")
      .insert(profileIds.map((profile_id) => ({ group_id: groupId, profile_id })));
    if (error) throw new Error(`Failed to update group members: ${error.message}`);
  }
}

/** §3 "Assign players to multiple groups" — additive, from the roster screen. */
export async function addPlayersToGroups(
  playerIds: string[],
  groupIds: string[],
): Promise<void> {
  if (playerIds.length === 0 || groupIds.length === 0) return;
  const supabase = await createClient();

  const rows = groupIds.flatMap((group_id) =>
    playerIds.map((player_id) => ({ group_id, player_id })),
  );

  const { error } = await supabase.from("group_players").upsert(rows);
  if (error) throw new Error(`Failed to add players to groups: ${error.message}`);
}

async function uniqueSlug(name: string): Promise<string> {
  const supabase = await createClient();
  const base = slugify(name) || "group";

  const { data } = await supabase.from("groups").select("slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((row) => row.slug));
  if (!taken.has(base)) return base;

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
}
