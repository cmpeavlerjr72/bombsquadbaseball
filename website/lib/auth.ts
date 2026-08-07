import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  hasPermission,
  isAdminRole,
  isStaffRole,
  type Permission,
} from "@/lib/permissions";
import type { Profile } from "@/lib/types";

/**
 * AUTH — who is signed in, and what are they allowed to do.
 *
 * Every protected page and server action starts with one of the `require*`
 * helpers below. They are the app-side half of authorization; the database
 * half is Row-Level Security (supabase/migrations/0002_rls.sql). Both exist on
 * purpose: RLS is the guarantee, these helpers are what produce a sensible
 * redirect instead of an empty page.
 *
 * `cache()` dedupes within a single request, so a layout and three components
 * calling getProfile() hit Supabase once.
 */

/** The signed-in user's profile, or null when signed out. */
export const getProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await createClient();

  // getUser() revalidates the JWT with Supabase rather than trusting the
  // cookie, which is what makes it safe to authorize against.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  return data ?? null;
});

/** Admin-configured permission overrides, keyed "role:permission". */
export const getPermissionOverrides = cache(async (): Promise<Map<string, boolean>> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("role_permissions")
    .select("role, permission, allowed");

  const map = new Map<string, boolean>();
  for (const row of data ?? []) {
    map.set(`${row.role}:${row.permission}`, row.allowed);
  }
  return map;
});

/** Require a signed-in user. Redirects to the login page otherwise. */
export async function requireProfile(returnTo?: string): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) {
    const next = returnTo ? `?next=${encodeURIComponent(returnTo)}` : "";
    redirect(`/login${next}`);
  }
  if (profile.archived) {
    redirect("/login?error=account_disabled");
  }
  return profile;
}

/** Require an admin or super admin. */
export async function requireAdmin(): Promise<Profile> {
  const profile = await requireProfile();
  if (!isAdminRole(profile.role)) redirect("/dashboard?error=forbidden");
  return profile;
}

/** Require any staff member (admin, coach, assistant coach). */
export async function requireStaff(): Promise<Profile> {
  const profile = await requireProfile();
  if (!isStaffRole(profile.role)) redirect("/dashboard?error=forbidden");
  return profile;
}

/** Require a specific permission from the §21 matrix. */
export async function requirePermission(permission: Permission): Promise<Profile> {
  const profile = await requireProfile();
  const overrides = await getPermissionOverrides();
  if (!hasPermission(profile.role, permission, overrides)) {
    redirect("/dashboard?error=forbidden");
  }
  return profile;
}

/**
 * Non-redirecting permission check, for hiding UI the user cannot use.
 * Always pair with a `requirePermission` on the action itself — hiding a
 * button is not access control.
 */
export async function can(permission: Permission): Promise<boolean> {
  const profile = await getProfile();
  if (!profile) return false;
  const overrides = await getPermissionOverrides();
  return hasPermission(profile.role, permission, overrides);
}

/** Convenience wrappers used all over the UI. */
export async function isAdmin(): Promise<boolean> {
  const profile = await getProfile();
  return profile ? isAdminRole(profile.role) : false;
}

export async function isStaff(): Promise<boolean> {
  const profile = await getProfile();
  return profile ? isStaffRole(profile.role) : false;
}

export function displayName(
  profile: Pick<Profile, "first_name" | "last_name" | "email"> | null,
): string {
  if (!profile) return "";
  const name = `${profile.first_name} ${profile.last_name}`.trim();
  return name || profile.email;
}
