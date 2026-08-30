"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, requirePermission, requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseAudienceForm } from "@/lib/audiences";
import { createAnnouncement } from "@/lib/announcements";
import {
  createEvent,
  updateEvent,
  setEventCancelled,
  cancelEventSeries,
  expandRecurrence,
  type RecurrenceInput,
  type RepeatFrequency,
} from "@/lib/events";
import {
  assignCoach,
  assignPlayersToTeam,
  createTeam,
  removeCoach,
  removePlayerFromTeam,
  setTeamArchived,
  updateTeam,
} from "@/lib/teams";
import { addPlayersToGroups, createGroup, setGroupArchived } from "@/lib/groups";
import { setPlayerStatus } from "@/lib/players";
import { createBulkCharges, createCharge, recordManualPayment, voidCharge } from "@/lib/payments";
import { setRegistrationStatus } from "@/lib/registration";
import {
  SPONSOR_TIERS,
  createSponsor,
  deleteSponsor,
  updateSponsor,
  uploadSponsorLogo,
} from "@/lib/sponsors";
import { ALL_PERMISSIONS } from "@/lib/permissions";
import { parseMoneyToCents } from "@/lib/format";
import type {
  ChargeType,
  EventType,
  PlayerStatus,
  RegistrationStatus,
  RosterType,
  UserRole,
} from "@/lib/types";

/**
 * ADMIN ACTIONS — the write side of the administrator dashboard (§3–§5, §8,
 * §9, §12, §15, §16, §18, §21).
 *
 * Every action opens with a `require*` call. That is the authorization gate;
 * the UI hiding a button is only a convenience.
 */

// ---------------------------------------------------------------------------
// §3 Player assignment
// ---------------------------------------------------------------------------

export async function assignPlayers(formData: FormData) {
  await requirePermission("players.assign");

  const playerIds = formData.getAll("player_ids").map(String).filter(Boolean);
  const teamId = String(formData.get("team_id") ?? "");
  const rosterType = (String(formData.get("roster_type") ?? "full") || "full") as RosterType;

  if (playerIds.length === 0 || !teamId) {
    redirect(`/admin/players?error=${encodeURIComponent("Select players and a team.")}`);
  }

  await assignPlayersToTeam(playerIds, teamId, rosterType);

  revalidatePath("/admin/players");
  revalidatePath("/admin/teams");
  redirect(`/admin/players?assigned=${playerIds.length}`);
}

export async function unassignPlayer(formData: FormData) {
  await requirePermission("players.assign");
  const playerId = String(formData.get("player_id") ?? "");
  const teamId = String(formData.get("team_id") ?? "");

  if (playerId && teamId) await removePlayerFromTeam(playerId, teamId);

  revalidatePath("/admin/players");
  revalidatePath(`/admin/teams/${teamId}`);
}

export async function changePlayerStatus(formData: FormData) {
  await requirePermission("players.edit_all");
  const playerId = String(formData.get("player_id") ?? "");
  const status = String(formData.get("status") ?? "") as PlayerStatus;

  if (playerId && status) await setPlayerStatus(playerId, status);

  revalidatePath("/admin/players");
}

export async function addToGroups(formData: FormData) {
  await requirePermission("groups.manage");
  const playerIds = formData.getAll("player_ids").map(String).filter(Boolean);
  const groupIds = formData.getAll("group_ids").map(String).filter(Boolean);

  await addPlayersToGroups(playerIds, groupIds);

  revalidatePath("/admin/players");
  revalidatePath("/admin/groups");
  redirect("/admin/players?grouped=1");
}

// ---------------------------------------------------------------------------
// §4 Team management
// ---------------------------------------------------------------------------

export async function newTeam(formData: FormData) {
  await requirePermission("teams.manage");

  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect(`/admin/teams?error=${encodeURIComponent("Team name is required.")}`);

  const team = await createTeam({
    name,
    age_division: String(formData.get("age_division") ?? "").trim() || null,
    season: String(formData.get("season") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
  });

  revalidatePath("/admin/teams");
  redirect(`/admin/teams/${team.id}`);
}

export async function saveTeam(formData: FormData) {
  await requirePermission("teams.manage");
  const teamId = String(formData.get("team_id") ?? "");
  if (!teamId) redirect("/admin/teams");

  await updateTeam(teamId, {
    name: String(formData.get("name") ?? "").trim(),
    age_division: String(formData.get("age_division") ?? "").trim() || null,
    season: String(formData.get("season") ?? "").trim() || null,
    description: String(formData.get("description") ?? "").trim() || null,
    logo_url: String(formData.get("logo_url") ?? "").trim() || null,
  });

  revalidatePath(`/admin/teams/${teamId}`);
  redirect(`/admin/teams/${teamId}?saved=1`);
}

export async function archiveTeam(formData: FormData) {
  await requirePermission("teams.manage");
  const teamId = String(formData.get("team_id") ?? "");
  const archived = formData.get("archived") === "true";

  if (teamId) await setTeamArchived(teamId, archived);

  revalidatePath("/admin/teams");
  redirect("/admin/teams");
}

export async function addCoach(formData: FormData) {
  await requirePermission("coaches.manage");
  const teamId = String(formData.get("team_id") ?? "");
  const profileId = String(formData.get("profile_id") ?? "");
  const isHead = formData.get("is_head") === "on";

  if (teamId && profileId) {
    await assignCoach(teamId, profileId, isHead);

    // A parent who takes on a team needs the coach role to see staff screens.
    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", profileId)
      .maybeSingle();

    if (data?.role === "parent" || data?.role === "volunteer") {
      await supabase
        .from("profiles")
        .update({ role: isHead ? "coach" : "assistant_coach" })
        .eq("id", profileId);
    }
  }

  revalidatePath(`/admin/teams/${teamId}`);
  redirect(`/admin/teams/${teamId}?coach=added`);
}

export async function dropCoach(formData: FormData) {
  await requirePermission("coaches.manage");
  const teamId = String(formData.get("team_id") ?? "");
  const profileId = String(formData.get("profile_id") ?? "");

  if (teamId && profileId) await removeCoach(teamId, profileId);

  revalidatePath(`/admin/teams/${teamId}`);
}

// ---------------------------------------------------------------------------
// §5 Custom groups
// ---------------------------------------------------------------------------

export async function newGroup(formData: FormData) {
  await requirePermission("groups.manage");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect(`/admin/groups?error=${encodeURIComponent("Group name is required.")}`);

  await createGroup({
    name,
    description: String(formData.get("description") ?? "").trim() || null,
  });

  revalidatePath("/admin/groups");
  redirect("/admin/groups?created=1");
}

export async function archiveGroup(formData: FormData) {
  await requirePermission("groups.manage");
  const groupId = String(formData.get("group_id") ?? "");
  const archived = formData.get("archived") === "true";

  if (groupId) await setGroupArchived(groupId, archived);

  revalidatePath("/admin/groups");
}

// ---------------------------------------------------------------------------
// §9 Events
// ---------------------------------------------------------------------------

function readEvent(formData: FormData) {
  const time = (key: string) => {
    const value = String(formData.get(key) ?? "").trim();
    return value || null;
  };

  return {
    type: String(formData.get("type") ?? "practice") as EventType,
    title: String(formData.get("title") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim() || null,
    event_date: String(formData.get("event_date") ?? ""),
    start_time: time("start_time"),
    end_time: time("end_time"),
    arrival_time: time("arrival_time"),
    location_name: String(formData.get("location_name") ?? "").trim() || null,
    location_address: String(formData.get("location_address") ?? "").trim() || null,
    maps_url: String(formData.get("maps_url") ?? "").trim() || null,
    notes: String(formData.get("notes") ?? "").trim() || null,
    uniform: String(formData.get("uniform") ?? "").trim() || null,
    rsvp_required: formData.get("rsvp_required") === "on",
  };
}

/** The repeat controls live only on the new-event form, not in readEvent —
 *  saveEvent edits a single occurrence and must never fan out. */
function readRecurrence(formData: FormData, eventDate: string): RecurrenceInput | null {
  const repeat = String(formData.get("repeat") ?? "none");
  if (repeat === "none") return null;

  const until = String(formData.get("repeat_until") ?? "").trim();
  if (!until || until < eventDate) {
    redirect(
      `/admin/events/new?error=${encodeURIComponent(
        "A repeating event needs a 'repeats through' date on or after the event date.",
      )}`,
    );
  }
  return { frequency: repeat as RepeatFrequency, until };
}

export async function newEvent(formData: FormData) {
  const profile = await requirePermission("events.create");
  const input = readEvent(formData);

  if (!input.title || !input.event_date) {
    redirect(
      `/admin/events/new?error=${encodeURIComponent("A title and a date are required.")}`,
    );
  }

  const audiences = parseAudienceForm(formData);
  if (audiences.length === 0) {
    redirect(
      `/admin/events/new?error=${encodeURIComponent("Choose who this event is for.")}`,
    );
  }

  const recurrence = readRecurrence(formData, input.event_date);
  const event = await createEvent(input, audiences, {
    createdBy: profile.id,
    notify: formData.get("notify") === "on",
    recurrence: recurrence ?? undefined,
  });

  revalidatePath("/calendar");
  revalidatePath("/admin/events");

  // expandRecurrence is pure, so re-running it just to count is safe.
  const total = recurrence ? expandRecurrence(input.event_date, recurrence).length : 1;
  if (total > 1) redirect(`/admin/events?createdSeries=${total}`);
  redirect(`/events/${event.id}`);
}

export async function saveEvent(formData: FormData) {
  await requirePermission("events.create");
  const eventId = String(formData.get("event_id") ?? "");
  if (!eventId) redirect("/admin/events");

  const audiences = parseAudienceForm(formData);
  await updateEvent(eventId, readEvent(formData), audiences.length > 0 ? audiences : undefined);

  revalidatePath(`/events/${eventId}`);
  revalidatePath("/calendar");
  redirect(`/events/${eventId}?saved=1`);
}

export async function cancelEvent(formData: FormData) {
  await requirePermission("events.create");
  const eventId = String(formData.get("event_id") ?? "");
  const cancelled = formData.get("cancelled") === "true";

  if (eventId) await setEventCancelled(eventId, cancelled);

  revalidatePath(`/events/${eventId}`);
  revalidatePath("/calendar");
  redirect(`/events/${eventId}`);
}

/** Cancel this occurrence and everything after it in the same series. */
export async function cancelSeries(formData: FormData) {
  await requirePermission("events.create");
  const eventId = String(formData.get("event_id") ?? "");
  const seriesId = String(formData.get("series_id") ?? "");
  const fromDate = String(formData.get("from_date") ?? "");

  if (seriesId && fromDate) await cancelEventSeries(seriesId, fromDate);

  revalidatePath(`/events/${eventId}`);
  revalidatePath("/calendar");
  revalidatePath("/admin/events");
  redirect(`/events/${eventId}`);
}

// ---------------------------------------------------------------------------
// §12 Announcements
// ---------------------------------------------------------------------------

export async function postAnnouncement(formData: FormData) {
  const profile = await requirePermission("announcements.create");

  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  if (!title || !body) {
    redirect(
      `/admin/announcements?error=${encodeURIComponent("A title and a message are required.")}`,
    );
  }

  const audiences = parseAudienceForm(formData);
  const { notified } = await createAnnouncement(
    {
      title,
      body,
      pinned: formData.get("pinned") === "on",
      notify_email: formData.get("notify_email") === "on",
      notify_sms: formData.get("notify_sms") === "on",
    },
    audiences,
    profile.id,
  );

  revalidatePath("/admin/announcements");
  revalidatePath("/dashboard");
  redirect(`/admin/announcements?posted=1&notified=${notified}`);
}

// ---------------------------------------------------------------------------
// §15 Payments
// ---------------------------------------------------------------------------

export async function newCharge(formData: FormData) {
  await requirePermission("payments.manage");

  const profileIds = formData.getAll("profile_ids").map(String).filter(Boolean);
  const description = String(formData.get("description") ?? "").trim();
  const amountCents = parseMoneyToCents(String(formData.get("amount") ?? ""));
  const type = String(formData.get("type") ?? "dues") as ChargeType;
  const dueDate = String(formData.get("due_date") ?? "").trim() || null;

  if (!description || amountCents <= 0 || profileIds.length === 0) {
    redirect(
      `/admin/payments?error=${encodeURIComponent(
        "Choose at least one family, a description, and an amount.",
      )}`,
    );
  }

  const count =
    profileIds.length === 1
      ? ((await createCharge({
          profile_id: profileIds[0],
          type,
          description,
          amount_cents: amountCents,
          due_date: dueDate,
        })),
        1)
      : await createBulkCharges({
          profileIds,
          type,
          description,
          amount_cents: amountCents,
          due_date: dueDate,
        });

  revalidatePath("/admin/payments");
  redirect(`/admin/payments?charged=${count}`);
}

export async function markChargePaid(formData: FormData) {
  await requirePermission("payments.manage");
  const chargeId = String(formData.get("charge_id") ?? "");
  const profileId = String(formData.get("profile_id") ?? "");
  const amountCents = Number.parseInt(String(formData.get("amount_cents") ?? "0"), 10);

  if (chargeId && profileId) {
    await recordManualPayment({ chargeId, profileId, amountCents });
  }

  revalidatePath("/admin/payments");
}

export async function voidChargeAction(formData: FormData) {
  await requirePermission("payments.manage");
  const chargeId = String(formData.get("charge_id") ?? "");
  if (chargeId) await voidCharge(chargeId);
  revalidatePath("/admin/payments");
}

// ---------------------------------------------------------------------------
// §16 Registration review
// ---------------------------------------------------------------------------

export async function reviewRegistration(formData: FormData) {
  const profile = await requirePermission("registration.manage");
  const registrationId = String(formData.get("registration_id") ?? "");
  const status = String(formData.get("status") ?? "") as RegistrationStatus;

  if (registrationId && status) {
    await setRegistrationStatus(registrationId, status, profile.id);
  }

  revalidatePath("/admin/registrations");
}

// ---------------------------------------------------------------------------
// §18 Sponsors
// ---------------------------------------------------------------------------

export async function newSponsor(formData: FormData) {
  await requirePermission("sponsors.manage");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect(`/admin/sponsors?error=${encodeURIComponent("Sponsor name is required.")}`);

  // A photo taken/picked on the admin's phone wins over a pasted URL.
  let logoUrl = String(formData.get("logo_url") ?? "").trim() || null;
  const logo = formData.get("logo");
  if (logo instanceof File && logo.size > 0) {
    const uploaded = await uploadSponsorLogo(logo, name);
    if ("error" in uploaded) {
      redirect(`/admin/sponsors?error=${encodeURIComponent(uploaded.error)}`);
    }
    logoUrl = uploaded.url;
  }

  await createSponsor({
    name,
    website_url: String(formData.get("website_url") ?? "").trim() || null,
    logo_url: logoUrl,
    tier: String(formData.get("tier") ?? "single"),
    blurb: String(formData.get("blurb") ?? "").trim() || null,
  });

  revalidatePath("/admin/sponsors");
  revalidatePath("/sponsors");
  redirect("/admin/sponsors?created=1");
}

/** Move an existing sponsor to a different tier (row control on the list). */
export async function setSponsorTier(formData: FormData) {
  await requirePermission("sponsors.manage");
  const sponsorId = String(formData.get("sponsor_id") ?? "");
  const tier = String(formData.get("tier") ?? "");

  if (sponsorId && SPONSOR_TIERS.some((t) => t.key === tier)) {
    await updateSponsor(sponsorId, { tier });
  }

  revalidatePath("/admin/sponsors");
  revalidatePath("/sponsors");
  redirect("/admin/sponsors?updated=1");
}

/** Swap an existing sponsor's logo for a freshly uploaded photo. */
export async function replaceSponsorLogo(formData: FormData) {
  await requirePermission("sponsors.manage");
  const sponsorId = String(formData.get("sponsor_id") ?? "");
  const name = String(formData.get("sponsor_name") ?? "sponsor");
  const logo = formData.get("logo");

  if (!sponsorId || !(logo instanceof File) || logo.size === 0) {
    redirect(`/admin/sponsors?error=${encodeURIComponent("Choose a photo to upload.")}`);
  }

  const uploaded = await uploadSponsorLogo(logo, name);
  if ("error" in uploaded) {
    redirect(`/admin/sponsors?error=${encodeURIComponent(uploaded.error)}`);
  }
  await updateSponsor(sponsorId, { logo_url: uploaded.url });

  revalidatePath("/admin/sponsors");
  revalidatePath("/sponsors");
  redirect("/admin/sponsors?updated=1");
}

export async function toggleSponsor(formData: FormData) {
  await requirePermission("sponsors.manage");
  const sponsorId = String(formData.get("sponsor_id") ?? "");
  const active = formData.get("active") === "true";

  if (sponsorId) await updateSponsor(sponsorId, { active });

  revalidatePath("/admin/sponsors");
  revalidatePath("/sponsors");
}

export async function removeSponsor(formData: FormData) {
  await requirePermission("sponsors.manage");
  const sponsorId = String(formData.get("sponsor_id") ?? "");
  if (sponsorId) await deleteSponsor(sponsorId);

  revalidatePath("/admin/sponsors");
  revalidatePath("/sponsors");
}

// ---------------------------------------------------------------------------
// §21 Roles and permissions
// ---------------------------------------------------------------------------

export async function changeRole(formData: FormData) {
  await requirePermission("roles.manage");
  const profileId = String(formData.get("profile_id") ?? "");
  const role = String(formData.get("role") ?? "") as UserRole;

  if (profileId && role) {
    const supabase = await createClient();
    await supabase.from("profiles").update({ role }).eq("id", profileId);
  }

  revalidatePath("/admin/people");
}

/**
 * §21 "Each role should have customizable permissions."
 * Saves the whole matrix for one role: every permission is written as an
 * explicit override, so a later change to the code defaults cannot silently
 * re-grant something an admin turned off.
 */
export async function savePermissions(formData: FormData) {
  await requirePermission("roles.manage");
  const role = String(formData.get("role") ?? "") as UserRole;
  if (!role) redirect("/admin/settings/roles");

  const granted = new Set(formData.getAll("permissions").map(String));
  const supabase = await createClient();

  await supabase.from("role_permissions").upsert(
    ALL_PERMISSIONS.map((permission) => ({
      role,
      permission,
      allowed: granted.has(permission),
      updated_at: new Date().toISOString(),
    })),
  );

  revalidatePath("/admin/settings/roles");
  redirect(`/admin/settings/roles?saved=${role}`);
}

/** Reset a role back to the defaults in lib/permissions.ts. */
export async function resetPermissions(formData: FormData) {
  await requirePermission("roles.manage");
  const role = String(formData.get("role") ?? "") as UserRole;
  if (!role) redirect("/admin/settings/roles");

  const supabase = await createClient();
  await supabase.from("role_permissions").delete().eq("role", role);

  revalidatePath("/admin/settings/roles");
  redirect(`/admin/settings/roles?reset=${role}`);
}

// ---------------------------------------------------------------------------
// Organization settings
// ---------------------------------------------------------------------------

export async function saveOrgSettings(formData: FormData) {
  await requirePermission("settings.manage");
  const supabase = await createClient();

  await supabase
    .from("org_settings")
    .update({
      name: String(formData.get("name") ?? "").trim(),
      tagline: String(formData.get("tagline") ?? "").trim(),
      contact_email: String(formData.get("contact_email") ?? "").trim() || null,
      contact_phone: String(formData.get("contact_phone") ?? "").trim() || null,
      age_cutoff_month: Number.parseInt(String(formData.get("age_cutoff_month") ?? "4"), 10),
      age_cutoff_day: Number.parseInt(String(formData.get("age_cutoff_day") ?? "30"), 10),
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);

  revalidatePath("/admin/settings");
  redirect("/admin/settings?saved=1");
}

/** Guard used by admin pages that only need "is this person staff/admin". */
export async function ensureAdmin() {
  await requireAdmin();
}

export async function ensureStaff() {
  await requireStaff();
}
