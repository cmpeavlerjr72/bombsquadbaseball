import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Player, PlayerEvaluation } from "@/lib/types";

/**
 * PLAYER EVALUATIONS — requirements §7 (Coach Dashboard).
 *
 * Staff-only by RLS. These are internal coaching assessments and the
 * requirements never place them on the parent dashboard, so they are not
 * exposed to families.
 */

export const EVALUATION_SKILLS = [
  { key: "hitting", label: "Hitting" },
  { key: "fielding", label: "Fielding" },
  { key: "throwing", label: "Throwing" },
  { key: "running", label: "Running" },
  { key: "attitude", label: "Attitude" },
] as const;

export type EvaluationWithPlayer = PlayerEvaluation & {
  player: Pick<Player, "id" | "first_name" | "last_name">;
};

export async function listEvaluations(
  options: { teamId?: string; playerId?: string } = {},
): Promise<EvaluationWithPlayer[]> {
  const supabase = await createClient();

  let query = supabase
    .from("player_evaluations")
    .select("*, players ( id, first_name, last_name )")
    .order("evaluated_on", { ascending: false })
    .limit(200);

  if (options.teamId) query = query.eq("team_id", options.teamId);
  if (options.playerId) query = query.eq("player_id", options.playerId);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load evaluations: ${error.message}`);

  type Row = PlayerEvaluation & {
    players: { id: string; first_name: string; last_name: string } | null;
  };

  return ((data as unknown as Row[] | null) ?? [])
    .filter((row) => row.players)
    .map((row) => {
      const { players, ...evaluation } = row;
      return { ...evaluation, player: players! };
    });
}

export async function createEvaluation(input: {
  player_id: string;
  team_id?: string | null;
  evaluator_id: string;
  hitting?: number | null;
  fielding?: number | null;
  throwing?: number | null;
  running?: number | null;
  attitude?: number | null;
  notes?: string | null;
}): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("player_evaluations").insert(input);
  if (error) throw new Error(`Failed to save evaluation: ${error.message}`);
}

/** Simple mean of the recorded skill scores, for a quick sort. */
export function overallScore(evaluation: PlayerEvaluation): number | null {
  const scores = EVALUATION_SKILLS.map(
    (skill) => evaluation[skill.key] as number | null,
  ).filter((value): value is number => typeof value === "number");

  if (scores.length === 0) return null;
  return Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10;
}
