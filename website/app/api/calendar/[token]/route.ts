import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildCalendar } from "@/lib/ical";
import { publicEnv } from "@/lib/env";
import type { OrgEvent } from "@/lib/types";

/**
 * §10 "Sync with Google Calendar" / "Sync with Apple Calendar".
 *
 * Calendar apps poll this URL on a schedule and cannot send session cookies,
 * so the secret token in the path IS the authentication. It is per-user and
 * revocable from /account/calendar-sync.
 *
 * Because there is no session, visibility has to be recomputed here rather
 * than leaning on RLS — hence the explicit team/group/player resolution below.
 * Getting this wrong would leak another family's schedule, so it mirrors the
 * audience rules in 0002_rls.sql exactly.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token: rawToken } = await params;

  // Subscription URLs end in `.ics` so calendar apps recognise the format;
  // the stored token does not include it.
  const token = rawToken.replace(/\.ics$/i, "");
  const supabase = createAdminClient();

  const { data: tokenRow } = await supabase
    .from("calendar_tokens")
    .select("profile_id")
    .eq("token", token)
    .maybeSingle();

  if (!tokenRow) {
    return new NextResponse("Calendar not found", { status: 404 });
  }

  const profileId = tokenRow.profile_id;

  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name, role, archived")
    .eq("id", profileId)
    .maybeSingle();

  if (!profile || profile.archived) {
    return new NextResponse("Calendar not found", { status: 404 });
  }

  const isStaff = ["super_admin", "admin", "coach", "assistant_coach"].includes(
    profile.role,
  );

  // What this account is connected to.
  const [{ data: guardianships }, { data: coaching }] = await Promise.all([
    supabase.from("player_guardians").select("player_id").eq("profile_id", profileId),
    supabase.from("team_coaches").select("team_id").eq("profile_id", profileId),
  ]);

  const playerIds = (guardianships ?? []).map((g) => g.player_id);
  const teamIds = new Set((coaching ?? []).map((c) => c.team_id));
  const groupIds = new Set<string>();

  if (playerIds.length > 0) {
    const [{ data: rosters }, { data: playerGroups }] = await Promise.all([
      supabase.from("team_players").select("team_id").in("player_id", playerIds),
      supabase.from("group_players").select("group_id").in("player_id", playerIds),
    ]);
    for (const row of rosters ?? []) teamIds.add(row.team_id);
    for (const row of playerGroups ?? []) groupIds.add(row.group_id);
  }

  const { data: myGroups } = await supabase
    .from("group_profiles")
    .select("group_id")
    .eq("profile_id", profileId);
  for (const row of myGroups ?? []) groupIds.add(row.group_id);

  // Events from roughly a season back to a season forward — enough history for
  // context without making the feed grow forever.
  const from = new Date();
  from.setMonth(from.getMonth() - 3);
  const to = new Date();
  to.setMonth(to.getMonth() + 12);

  const { data: events } = await supabase
    .from("events")
    .select("*, event_audiences ( kind, team_id, group_id, player_id, profile_id )")
    .gte("event_date", from.toISOString().slice(0, 10))
    .lte("event_date", to.toISOString().slice(0, 10))
    .order("event_date");

  type Row = OrgEvent & {
    event_audiences: {
      kind: string;
      team_id: string | null;
      group_id: string | null;
      player_id: string | null;
      profile_id: string | null;
    }[];
  };

  // Row extends OrgEvent, so the filtered list is already the shape
  // buildCalendar needs; the extra join column is simply ignored.
  const visible: OrgEvent[] = ((events as unknown as Row[] | null) ?? []).filter(
    (event) =>
      event.event_audiences.some((audience) => {
        switch (audience.kind) {
          case "organization":
            return true;
          case "coaches":
            return isStaff;
          case "team":
            return audience.team_id ? teamIds.has(audience.team_id) : false;
          case "group":
            return audience.group_id ? groupIds.has(audience.group_id) : false;
          case "player":
            return audience.player_id ? playerIds.includes(audience.player_id) : false;
          case "profile":
            return audience.profile_id === profileId;
          default:
            return false;
        }
      }),
  );

  const ics = buildCalendar(visible, {
    calendarName: `Bomb Squad — ${profile.first_name} ${profile.last_name}`.trim(),
    siteUrl: publicEnv.siteUrl,
  });

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="bomb-squad.ics"',
      // Calendar clients poll frequently; a short cache spares the database
      // without making schedule changes take long to appear.
      "Cache-Control": "public, max-age=900",
    },
  });
}
