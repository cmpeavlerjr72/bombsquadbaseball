"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getPermissionOverrides, requirePermission } from "@/lib/auth";
import { hasPermission, isAdminRole, isStaffRole } from "@/lib/permissions";
import { createAdminClient } from "@/lib/supabase/admin";
import { assignCoach } from "@/lib/teams";
import { publicEnv } from "@/lib/env";
import { ROLE_LABELS, type UserRole } from "@/lib/types";

/**
 * INVITING STAFF — §8 coach and administrator management.
 *
 * Without this, onboarding a coach meant: tell them to self-register, wait for
 * them to confirm, wait for them to tell you they had, then find them in the
 * directory and change their role. Four steps with a human handoff in the
 * middle, repeated for every coach.
 *
 * An invite creates the account with the right role up front and emails a
 * set-password link, so the person lands already on their team.
 *
 * Handing the organization over to the client depends on this too — they need
 * to be able to create other administrators without a developer running SQL.
 */

const InviteSchema = z.object({
  email: z.email("Enter a valid email address."),
  first_name: z.string().trim().min(1, "Enter a first name."),
  last_name: z.string().trim().min(1, "Enter a last name."),
  role: z.enum([
    "super_admin",
    "admin",
    "coach",
    "assistant_coach",
    "parent",
    "volunteer",
  ]),
  team_id: z.string().optional(),
});

function back(message: string, tone: "error" | "ok" = "error"): never {
  redirect(`/admin/people?${tone === "ok" ? "invited" : "error"}=${encodeURIComponent(message)}`);
}

export async function inviteMember(formData: FormData) {
  const actor = await requirePermission("parents.manage");
  const overrides = await getPermissionOverrides();

  const parsed = InviteSchema.safeParse({
    email: formData.get("email"),
    first_name: formData.get("first_name"),
    last_name: formData.get("last_name"),
    role: formData.get("role"),
    team_id: formData.get("team_id") || undefined,
  });

  if (!parsed.success) back(parsed.error.issues[0].message);

  const { email, first_name, last_name, role, team_id } = parsed.data;
  const normalized = email.toLowerCase().trim();

  // Granting administrative access is a bigger deal than adding a coach, so it
  // needs the permission that governs roles — not just directory management.
  if (isAdminRole(role) && !hasPermission(actor.role, "roles.manage", overrides)) {
    back("You do not have permission to create administrators.");
  }
  // Only a super administrator can mint another super administrator; otherwise
  // an admin could quietly grant themselves a level they were not given.
  if (role === "super_admin" && actor.role !== "super_admin") {
    back("Only a Super Administrator can create another Super Administrator.");
  }

  const supabase = createAdminClient();

  // Already registered? Then this is a role change, not an invite. Say so
  // rather than failing with a duplicate-user error.
  const { data: existing } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, role")
    .eq("email", normalized)
    .maybeSingle();

  if (existing) {
    await supabase.from("profiles").update({ role }).eq("id", existing.id);
    if (team_id && isStaffRole(role)) {
      await assignCoach(team_id, existing.id, role === "coach");
    }
    revalidatePath("/admin/people");
    back(
      `${existing.first_name} ${existing.last_name} already had an account — their role is now ${ROLE_LABELS[role]}.`,
      "ok",
    );
  }

  // The invite email lands on /auth/callback, which exchanges the token for a
  // session and forwards to the set-password screen.
  const { data: invited, error } = await supabase.auth.admin.inviteUserByEmail(
    normalized,
    {
      data: { first_name, last_name },
      redirectTo: `${publicEnv.siteUrl}/auth/callback?next=/reset-password%3Finvited%3D1`,
    },
  );

  if (error) {
    back(
      error.message.includes("rate")
        ? "Supabase's built-in mailer is rate limited. Configure custom SMTP to send invites reliably."
        : `Could not send the invite: ${error.message}`,
    );
  }

  const userId = invited.user.id;

  // handle_new_user() has already created the profile row; set the role it
  // was invited for.
  await supabase.from("profiles").update({ role }).eq("id", userId);

  if (team_id && isStaffRole(role)) {
    await assignCoach(team_id, userId, role === "coach");
  }

  revalidatePath("/admin/people");
  revalidatePath("/admin/teams");
  back(
    `Invite sent to ${normalized} as ${ROLE_LABELS[role]}. They will be prompted to set a password.`,
    "ok",
  );
}

/** Resend an invite that never arrived or expired. */
export async function resendInvite(formData: FormData) {
  await requirePermission("parents.manage");
  const email = String(formData.get("email") ?? "").toLowerCase().trim();
  if (!email) back("No email address given.");

  const supabase = createAdminClient();
  const { error } = await supabase.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${publicEnv.siteUrl}/auth/callback?next=/reset-password%3Finvited%3D1`,
  });

  if (error) back(`Could not resend: ${error.message}`);
  back(`Invite resent to ${email}.`, "ok");
}

/**
 * Deactivate an account without deleting it — their attendance history,
 * payments, and messages have to survive, so `archived` hides them from
 * directories and blocks sign-in instead.
 */
export async function setArchived(formData: FormData) {
  const actor = await requirePermission("parents.manage");
  const profileId = String(formData.get("profile_id") ?? "");
  const archived = formData.get("archived") === "true";

  if (profileId === actor.id) back("You cannot deactivate your own account.");

  const supabase = createAdminClient();
  const { data: target } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", profileId)
    .maybeSingle();

  if (target && isAdminRole(target.role as UserRole) && actor.role !== "super_admin") {
    back("Only a Super Administrator can deactivate another administrator.");
  }

  await supabase.from("profiles").update({ archived }).eq("id", profileId);
  revalidatePath("/admin/people");
}
