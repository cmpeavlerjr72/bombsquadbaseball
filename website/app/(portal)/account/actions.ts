"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Profile and notification preferences (§12/§13 opt-ins). */
export async function saveAccount(formData: FormData) {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase
    .from("profiles")
    .update({
      first_name: String(formData.get("first_name") ?? "").trim(),
      last_name: String(formData.get("last_name") ?? "").trim(),
      phone: String(formData.get("phone") ?? "").trim() || null,
      email_notifications: formData.get("email_notifications") === "on",
      sms_opt_in: formData.get("sms_opt_in") === "on",
    })
    .eq("id", profile.id);

  revalidatePath("/account");
  redirect(
    error
      ? `/account?error=${encodeURIComponent(error.message)}`
      : "/account?saved=1",
  );
}

/**
 * §10 Rotate the calendar feed token. Anyone holding the old URL — a coach who
 * left, a shared family device — loses access immediately.
 */
export async function regenerateCalendarToken() {
  const profile = await requireProfile();
  const supabase = await createClient();

  // 24 random bytes, hex-encoded, matching the column default.
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

  await supabase
    .from("calendar_tokens")
    .upsert({ profile_id: profile.id, token });

  revalidatePath("/account/calendar-sync");
  redirect("/account/calendar-sync?rotated=1");
}
