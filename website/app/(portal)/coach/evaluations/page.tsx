import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { saveEvaluation } from "@/app/(portal)/coach/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  DataTable,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormTextarea } from "@/components/ui/FormField";
import { requirePermission } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { listMyCoachedTeams, listTeams, getRoster } from "@/lib/teams";
import {
  EVALUATION_SKILLS,
  listEvaluations,
  overallScore,
} from "@/lib/evaluations";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Player evaluations" };

/** §7 Player evaluations — internal coaching notes, never shown to families. */
export default async function EvaluationsPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const profile = await requirePermission("evaluations.manage");

  const teams = isAdminRole(profile.role)
    ? await listTeams()
    : await listMyCoachedTeams();

  const selectedTeam = teams.find((team) => team.id === params.team) ?? teams[0];

  const [roster, evaluations] = await Promise.all([
    selectedTeam ? getRoster(selectedTeam.id) : Promise.resolve([]),
    listEvaluations(selectedTeam ? { teamId: selectedTeam.id } : {}),
  ]);

  return (
    <>
      <PageHeader
        title="Player evaluations"
        description="Private coaching assessments. Parents never see these."
      />

      {params.saved && (
        <Alert tone="success" className="mb-6">
          Evaluation saved.
        </Alert>
      )}

      {teams.length === 0 ? (
        <EmptyState
          title="No teams assigned"
          description="Evaluations are recorded per team. Ask an administrator to assign you to one."
        />
      ) : (
        <>
          <div className="mb-6 flex flex-wrap gap-2">
            {teams.map((team) => (
              <a
                key={team.id}
                href={`/coach/evaluations?team=${team.id}`}
                aria-current={team.id === selectedTeam?.id ? "page" : undefined}
                className={`rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
                  team.id === selectedTeam?.id
                    ? "border-primary bg-primary text-white"
                    : "border-border bg-surface text-ink hover:border-primary"
                }`}
              >
                {team.name}
              </a>
            ))}
          </div>

          {roster.length === 0 ? (
            <EmptyState title="No players on this roster yet" />
          ) : (
            <Card className="mb-6">
              <h2 className="mb-4 text-lg font-bold text-ink">New evaluation</h2>
              <form action={saveEvaluation} className="space-y-4">
                <input type="hidden" name="team_id" value={selectedTeam?.id ?? ""} />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="player_id" className="block text-sm font-semibold text-ink">
                      Player <span className="text-primary">*</span>
                    </label>
                    <select
                      id="player_id"
                      name="player_id"
                      required
                      className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                    >
                      {roster.map((entry) => (
                        <option key={entry.player.id} value={entry.player.id}>
                          {entry.player.last_name}, {entry.player.first_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-5">
                  {EVALUATION_SKILLS.map((skill) => (
                    <div key={skill.key}>
                      <label
                        htmlFor={skill.key}
                        className="block text-sm font-semibold text-ink"
                      >
                        {skill.label}
                      </label>
                      <select
                        id={skill.key}
                        name={skill.key}
                        defaultValue=""
                        className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                      >
                        <option value="">—</option>
                        {[1, 2, 3, 4, 5].map((score) => (
                          <option key={score} value={score}>
                            {score}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <FormTextarea
                  label="Notes"
                  name="notes"
                  rows={3}
                  placeholder="What they did well, what to work on next."
                />

                <div className="flex justify-end">
                  <Button type="submit">Save evaluation</Button>
                </div>
              </form>
            </Card>
          )}

          <h2 className="mb-3 text-lg font-bold text-ink">Recent evaluations</h2>
          {evaluations.length === 0 ? (
            <p className="text-sm text-muted">Nothing recorded yet.</p>
          ) : (
            <DataTable>
              <TableHead
                columns={[
                  "Date",
                  "Player",
                  ...EVALUATION_SKILLS.map((skill) => skill.label),
                  "Overall",
                  "Notes",
                ]}
              />
              <TableBody>
                {evaluations.map((evaluation) => (
                  <TableRow key={evaluation.id}>
                    <TableCell className="text-muted">
                      {formatDate(evaluation.evaluated_on, "short")}
                    </TableCell>
                    <TableCell className="font-medium text-ink">
                      {evaluation.player.last_name}, {evaluation.player.first_name}
                    </TableCell>
                    {EVALUATION_SKILLS.map((skill) => (
                      <TableCell key={skill.key} className="text-muted">
                        {evaluation[skill.key] ?? "—"}
                      </TableCell>
                    ))}
                    <TableCell className="font-semibold text-ink">
                      {overallScore(evaluation) ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted">
                      {evaluation.notes ?? "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </DataTable>
          )}
        </>
      )}
    </>
  );
}
