"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { getForm, isOpen, submitRegistration } from "@/lib/registration";

/** §16 Submit a registration or tryout signup for one of your own players. */
export async function submitRegistrationAction(formData: FormData) {
  const profile = await requireProfile();

  const formId = String(formData.get("form_id") ?? "");
  const playerId = String(formData.get("player_id") ?? "");

  if (!formId || !playerId) {
    redirect(`/registration?error=${encodeURIComponent("Choose a player to register.")}`);
  }

  const form = await getForm(formId);
  if (!form) redirect(`/registration?error=${encodeURIComponent("That form no longer exists.")}`);

  // Re-check the window server-side: the page may have been open in a tab for
  // hours after registration closed.
  const status = isOpen(form);
  if (!status.open) {
    redirect(`/registration?error=${encodeURIComponent(status.reason ?? "Registration is closed.")}`);
  }

  // Custom questions defined on the form are posted as `answer_<key>`.
  const answers: Record<string, string> = {};
  for (const question of form.questions) {
    const value = formData.get(`answer_${question.key}`);
    if (value !== null) answers[question.key] = String(value);
  }

  try {
    await submitRegistration({
      formId,
      playerId,
      submittedBy: profile.id,
      answers,
    });
  } catch (error) {
    redirect(
      `/registration?error=${encodeURIComponent(
        error instanceof Error ? error.message : "Could not submit registration.",
      )}`,
    );
  }

  revalidatePath("/registration");
  revalidatePath("/payments");
  redirect("/registration?submitted=1");
}
