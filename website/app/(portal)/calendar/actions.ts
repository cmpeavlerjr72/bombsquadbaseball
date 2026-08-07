"use server";

import { revalidatePath } from "next/cache";
import { setAttendance } from "@/lib/attendance";
import { requireProfile } from "@/lib/auth";
import type { AttendanceStatus } from "@/lib/types";

/**
 * §11 Attendance responses.
 *
 * RLS is what actually stops a parent RSVPing for someone else's child; this
 * action only validates shape and refreshes the pages that show the answer.
 */
export async function rsvp(formData: FormData) {
  await requireProfile();

  const eventId = String(formData.get("event_id") ?? "");
  const playerId = String(formData.get("player_id") ?? "");
  const status = String(formData.get("status") ?? "") as AttendanceStatus;
  const note = formData.get("note") ? String(formData.get("note")) : null;

  const valid: AttendanceStatus[] = ["attending", "not_attending", "late", "unsure"];
  if (!eventId || !playerId || !valid.includes(status)) return;

  await setAttendance(eventId, playerId, status, note);

  revalidatePath("/dashboard");
  revalidatePath("/calendar");
  revalidatePath(`/events/${eventId}`);
}
