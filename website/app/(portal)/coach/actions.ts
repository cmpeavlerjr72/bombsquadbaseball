"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createEvaluation, EVALUATION_SKILLS } from "@/lib/evaluations";

/** §7 Record a player evaluation. */
export async function saveEvaluation(formData: FormData) {
  const profile = await requirePermission("evaluations.manage");

  const playerId = String(formData.get("player_id") ?? "");
  const teamId = String(formData.get("team_id") ?? "") || null;
  if (!playerId) redirect("/coach/evaluations");

  const score = (key: string): number | null => {
    const raw = String(formData.get(key) ?? "");
    if (!raw) return null;
    const value = Number.parseInt(raw, 10);
    return value >= 1 && value <= 5 ? value : null;
  };

  const scores = Object.fromEntries(
    EVALUATION_SKILLS.map((skill) => [skill.key, score(skill.key)]),
  ) as Record<(typeof EVALUATION_SKILLS)[number]["key"], number | null>;

  await createEvaluation({
    player_id: playerId,
    team_id: teamId,
    evaluator_id: profile.id,
    ...scores,
    notes: String(formData.get("notes") ?? "").trim() || null,
  });

  revalidatePath("/coach/evaluations");
  redirect(`/coach/evaluations?saved=1${teamId ? `&team=${teamId}` : ""}`);
}
