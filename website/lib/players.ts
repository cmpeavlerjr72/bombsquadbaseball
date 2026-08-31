import "server-only";

import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  EmergencyContact,
  Player,
  PlayerStatus,
  Profile,
} from "@/lib/types";

/**
 * PLAYERS — requirements §2 (Player Profiles) and §3 (Administrator Player
 * Assignment).
 *
 * Reads go through the session client so Row-Level Security decides what the
 * caller sees: a parent gets their own children, a coach gets their roster, an
 * admin gets everyone. That means these functions are safe to call from any
 * dashboard without re-implementing the scoping rules per page.
 */

export type PlayerFilters = {
  search?: string;
  status?: PlayerStatus | "all";
  teamId?: string | "unassigned" | "all";
  groupId?: string;
  division?: string;
};

export type PlayerListItem = Player & {
  teams: { id: string; name: string; slug: string; roster_type: string }[];
  guardians: Pick<Profile, "id" | "first_name" | "last_name" | "email" | "phone">[];
};

/**
 * The main player list behind the admin roster screens. Supports the §3
 * requirements: search, filter by status, filter by team, and the Unassigned
 * Players view.
 */
export async function listPlayers(
  filters: PlayerFilters = {},
): Promise<PlayerListItem[]> {
  const supabase = await createClient();

  let query = supabase
    .from("players")
    .select(
      `*,
       team_players ( roster_type, teams ( id, name, slug ) ),
       player_guardians ( profiles ( id, first_name, last_name, email, phone ) )`,
    )
    .order("last_name")
    .order("first_name");

  if (filters.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters.division) {
    query = query.eq("age_division", filters.division);
  }
  if (filters.search) {
    const term = `%${filters.search}%`;
    query = query.or(
      `first_name.ilike.${term},last_name.ilike.${term},preferred_name.ilike.${term}`,
    );
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load players: ${error.message}`);

  type Row = Player & {
    team_players: { roster_type: string; teams: { id: string; name: string; slug: string } | null }[];
    player_guardians: {
      profiles: Pick<Profile, "id" | "first_name" | "last_name" | "email" | "phone"> | null;
    }[];
  };

  let players: PlayerListItem[] = (data as unknown as Row[]).map((row) => {
    const { team_players, player_guardians, ...player } = row;
    return {
      ...player,
      teams: team_players
        .filter((tp) => tp.teams)
        .map((tp) => ({ ...tp.teams!, roster_type: tp.roster_type })),
      guardians: player_guardians.map((pg) => pg.profiles).filter(Boolean) as PlayerListItem["guardians"],
    };
  });

  // Team filtering happens here rather than in SQL because "unassigned" is the
  // absence of a join row, which Postgrest cannot express as a simple filter.
  if (filters.teamId === "unassigned") {
    players = players.filter((p) => p.teams.length === 0);
  } else if (filters.teamId && filters.teamId !== "all") {
    players = players.filter((p) => p.teams.some((t) => t.id === filters.teamId));
  }

  if (filters.groupId) {
    const { data: members } = await supabase
      .from("group_players")
      .select("player_id")
      .eq("group_id", filters.groupId);
    const ids = new Set((members ?? []).map((m) => m.player_id));
    players = players.filter((p) => ids.has(p.id));
  }

  return players;
}

/** §3 "New player registrations appear in an Unassigned Players list". */
export async function listUnassignedPlayers(): Promise<PlayerListItem[]> {
  return listPlayers({ teamId: "unassigned" });
}

export async function getPlayer(playerId: string): Promise<PlayerListItem | null> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("players")
    .select(
      `*,
       team_players ( roster_type, teams ( id, name, slug ) ),
       player_guardians ( relationship, is_primary, can_edit,
                          profiles ( id, first_name, last_name, email, phone ) )`,
    )
    .eq("id", playerId)
    .maybeSingle();

  if (error) throw new Error(`Failed to load player: ${error.message}`);
  if (!data) return null;

  const row = data as unknown as Player & {
    team_players: { roster_type: string; teams: { id: string; name: string; slug: string } | null }[];
    player_guardians: {
      profiles: Pick<Profile, "id" | "first_name" | "last_name" | "email" | "phone"> | null;
    }[];
  };

  const { team_players, player_guardians, ...player } = row;
  return {
    ...player,
    teams: team_players
      .filter((tp) => tp.teams)
      .map((tp) => ({ ...tp.teams!, roster_type: tp.roster_type })),
    guardians: player_guardians
      .map((pg) => pg.profiles)
      .filter(Boolean) as PlayerListItem["guardians"],
  };
}

/** Players the signed-in user is a guardian of — powers the parent dashboard. */
export async function listMyPlayers(): Promise<PlayerListItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: links } = await supabase
    .from("player_guardians")
    .select("player_id")
    .eq("profile_id", user.id);

  const ids = (links ?? []).map((l) => l.player_id);
  if (ids.length === 0) return [];

  const all = await listPlayers();
  return all.filter((p) => ids.includes(p.id));
}

export async function getEmergencyContacts(
  playerId: string,
): Promise<EmergencyContact[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("emergency_contacts")
    .select("*")
    .eq("player_id", playerId)
    .order("priority");
  return data ?? [];
}

/** Distinct age divisions currently in use, for filter dropdowns. */
export async function listDivisions(): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("players")
    .select("age_division")
    .not("age_division", "is", null);

  const divisions = new Set((data ?? []).map((r) => r.age_division as string));
  return [...divisions].sort((a, b) => Number.parseInt(a) - Number.parseInt(b));
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export type PlayerInput = Omit<
  Partial<Player>,
  "id" | "created_at" | "updated_at" | "age_division"
> & {
  first_name: string;
  last_name: string;
  date_of_birth: string;
};

/**
 * Create a player and attach the creating account as a guardian.
 * §1: one account can manage multiple players, so this is additive.
 */
export async function createPlayer(
  input: PlayerInput,
  guardianProfileId: string,
): Promise<Player> {
  const supabase = await createClient();

  // No RETURNING on this insert: the players SELECT policy (can_view_player)
  // only passes once the guardian link exists, so a parent asking for the new
  // row back here is denied by RLS. Generate the id ourselves, link the
  // guardian, and only then read the row back.
  const id = randomUUID();
  const { error } = await supabase.from("players").insert({ ...input, id });
  if (error) throw new Error(`Failed to create player: ${error.message}`);

  const { error: linkError } = await supabase.from("player_guardians").insert({
    player_id: id,
    profile_id: guardianProfileId,
    is_primary: true,
    can_edit: true,
  });

  if (linkError) {
    throw new Error(`Player created but guardian link failed: ${linkError.message}`);
  }

  const { data, error: readError } = await supabase
    .from("players")
    .select()
    .eq("id", id)
    .single();

  if (readError) throw new Error(`Failed to load new player: ${readError.message}`);
  return data;
}

export async function updatePlayer(
  playerId: string,
  input: Partial<PlayerInput>,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("players").update(input).eq("id", playerId);
  if (error) throw new Error(`Failed to update player: ${error.message}`);
}

/** §3 Prospect / Waitlist / Inactive status changes. */
export async function setPlayerStatus(
  playerId: string,
  status: PlayerStatus,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("players")
    .update({ status })
    .eq("id", playerId);
  if (error) throw new Error(`Failed to update status: ${error.message}`);
}

export async function replaceEmergencyContacts(
  playerId: string,
  contacts: Omit<EmergencyContact, "id" | "player_id">[],
): Promise<void> {
  const supabase = await createClient();

  await supabase.from("emergency_contacts").delete().eq("player_id", playerId);

  const rows = contacts
    .filter((c) => c.name && c.phone)
    .map((c, index) => ({ ...c, player_id: playerId, priority: index + 1 }));

  if (rows.length > 0) {
    const { error } = await supabase.from("emergency_contacts").insert(rows);
    if (error) throw new Error(`Failed to save emergency contacts: ${error.message}`);
  }
}

/** Add a second guardian by email — the split-household case. */
export async function addGuardianByEmail(
  playerId: string,
  email: string,
  relationship = "Parent/Guardian",
): Promise<{ ok: boolean; error?: string }> {
  // Admin client: the inviting parent cannot read other profiles, but we still
  // need to find the account by email. Only the link is created here — no
  // profile data is returned to the caller.
  const supabase = createAdminClient();

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", email.toLowerCase().trim())
    .maybeSingle();

  if (!profile) {
    return {
      ok: false,
      error: "No account found with that email. Ask them to register first.",
    };
  }

  const { error } = await supabase.from("player_guardians").upsert({
    player_id: playerId,
    profile_id: profile.id,
    relationship,
    is_primary: false,
    can_edit: true,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function removeGuardian(
  playerId: string,
  profileId: string,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("player_guardians")
    .delete()
    .eq("player_id", playerId)
    .eq("profile_id", profileId);
  if (error) throw new Error(`Failed to remove guardian: ${error.message}`);
}
