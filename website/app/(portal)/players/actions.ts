"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/auth";
import {
  addGuardianByEmail,
  createPlayer,
  removeGuardian,
  replaceEmergencyContacts,
  updatePlayer,
} from "@/lib/players";

/**
 * §2 Player profile create/edit, §1 multiple players per account.
 *
 * `age_division` is intentionally absent — it is derived from the date of
 * birth by a database trigger, so there is no way for the form and the stored
 * value to disagree.
 */

const PlayerSchema = z.object({
  first_name: z.string().trim().min(1, "Enter the player's first name."),
  last_name: z.string().trim().min(1, "Enter the player's last name."),
  preferred_name: z.string().trim().optional(),
  date_of_birth: z.string().min(1, "Enter a date of birth."),
  jersey_number_preference: z.string().trim().optional(),
  primary_position: z.string().trim().optional(),
  secondary_position: z.string().trim().optional(),
  bats: z.string().trim().optional(),
  throws: z.string().trim().optional(),
  school: z.string().trim().optional(),
  grad_year: z.string().trim().optional(),
  uniform_jersey_size: z.string().trim().optional(),
  uniform_pant_size: z.string().trim().optional(),
  uniform_hat_size: z.string().trim().optional(),
  medical_notes: z.string().trim().optional(),
  allergies: z.string().trim().optional(),
  physician_name: z.string().trim().optional(),
  physician_phone: z.string().trim().optional(),
  insurance_provider: z.string().trim().optional(),
  insurance_policy_number: z.string().trim().optional(),
});

function readPlayer(formData: FormData) {
  const raw = Object.fromEntries(
    [...PlayerSchema.keyof().options].map((key) => [key, formData.get(key) ?? ""]),
  );
  return PlayerSchema.safeParse(raw);
}

/** Emergency contacts arrive as parallel arrays from the repeated fieldset. */
function readEmergencyContacts(formData: FormData) {
  const names = formData.getAll("ec_name").map(String);
  const relationships = formData.getAll("ec_relationship").map(String);
  const phones = formData.getAll("ec_phone").map(String);
  const emails = formData.getAll("ec_email").map(String);

  return names
    .map((name, index) => ({
      name: name.trim(),
      relationship: relationships[index]?.trim() || null,
      phone: phones[index]?.trim() ?? "",
      alt_phone: null,
      email: emails[index]?.trim() || null,
      priority: index + 1,
    }))
    .filter((contact) => contact.name && contact.phone);
}

function toRow(data: z.infer<typeof PlayerSchema>) {
  return {
    ...data,
    preferred_name: data.preferred_name || null,
    jersey_number_preference: data.jersey_number_preference || null,
    primary_position: data.primary_position || null,
    secondary_position: data.secondary_position || null,
    bats: data.bats || null,
    throws: data.throws || null,
    school: data.school || null,
    grad_year: data.grad_year ? Number.parseInt(data.grad_year, 10) : null,
    uniform_jersey_size: data.uniform_jersey_size || null,
    uniform_pant_size: data.uniform_pant_size || null,
    uniform_hat_size: data.uniform_hat_size || null,
    medical_notes: data.medical_notes || null,
    allergies: data.allergies || null,
    physician_name: data.physician_name || null,
    physician_phone: data.physician_phone || null,
    insurance_provider: data.insurance_provider || null,
    insurance_policy_number: data.insurance_policy_number || null,
  };
}

export async function addPlayer(formData: FormData) {
  const profile = await requireProfile();
  const parsed = readPlayer(formData);

  if (!parsed.success) {
    redirect(`/players/new?error=${encodeURIComponent(parsed.error.issues[0].message)}`);
  }

  const player = await createPlayer(toRow(parsed.data), profile.id);

  const contacts = readEmergencyContacts(formData);
  if (contacts.length > 0) {
    await replaceEmergencyContacts(player.id, contacts);
  }

  revalidatePath("/players");
  revalidatePath("/dashboard");
  redirect(`/players/${player.id}?created=1`);
}

export async function savePlayer(formData: FormData) {
  await requireProfile();
  const playerId = String(formData.get("player_id") ?? "");
  const parsed = readPlayer(formData);

  if (!playerId) redirect("/players");
  if (!parsed.success) {
    redirect(
      `/players/${playerId}/edit?error=${encodeURIComponent(parsed.error.issues[0].message)}`,
    );
  }

  await updatePlayer(playerId, toRow(parsed.data));
  await replaceEmergencyContacts(playerId, readEmergencyContacts(formData));

  revalidatePath(`/players/${playerId}`);
  revalidatePath("/players");
  redirect(`/players/${playerId}?saved=1`);
}

/** §1 A second guardian (split households) gets their own login, not a shared one. */
export async function inviteGuardian(formData: FormData) {
  await requireProfile();
  const playerId = String(formData.get("player_id") ?? "");
  const email = String(formData.get("email") ?? "");
  const relationship = String(formData.get("relationship") ?? "Parent/Guardian");

  if (!playerId || !email) redirect("/players");

  const result = await addGuardianByEmail(playerId, email, relationship);
  revalidatePath(`/players/${playerId}`);

  redirect(
    result.ok
      ? `/players/${playerId}?guardian=added`
      : `/players/${playerId}?error=${encodeURIComponent(result.error ?? "Could not add guardian.")}`,
  );
}

export async function dropGuardian(formData: FormData) {
  await requireProfile();
  const playerId = String(formData.get("player_id") ?? "");
  const profileId = String(formData.get("profile_id") ?? "");
  if (!playerId || !profileId) redirect("/players");

  await removeGuardian(playerId, profileId);
  revalidatePath(`/players/${playerId}`);
  redirect(`/players/${playerId}?guardian=removed`);
}
