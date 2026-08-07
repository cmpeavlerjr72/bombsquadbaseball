import { Card } from "@/components/ui/Card";
import type { Group, Team } from "@/lib/types";

/**
 * AUDIENCE PICKER — the shared "who is this for?" control.
 *
 * Used by events (§9), announcements (§12), messages (§13), and documents
 * (§14), all of which target the same set of things. Its field names match
 * `parseAudienceForm` in lib/audiences.ts, so any form that includes this
 * component gets audience parsing for free.
 *
 * Plain radios and checkboxes on purpose: it works without JavaScript, and a
 * coach on a phone at a field can use it with one thumb.
 */
export function AudiencePicker({
  teams,
  groups,
  canMessageOrg = true,
  defaultScope = "custom",
  selectedTeamIds = [],
  selectedGroupIds = [],
}: {
  teams: Pick<Team, "id" | "name" | "age_division">[];
  groups: Pick<Group, "id" | "name">[];
  /** Hide the organization-wide option for roles that may not use it. */
  canMessageOrg?: boolean;
  defaultScope?: "organization" | "coaches" | "custom";
  selectedTeamIds?: string[];
  selectedGroupIds?: string[];
}) {
  return (
    <Card>
      <h2 className="mb-1 text-lg font-bold text-ink">Who is this for?</h2>
      <p className="mb-4 text-sm text-muted">
        Teams and groups stay current automatically — anyone added to the roster
        later is included, and anyone who leaves stops receiving it.
      </p>

      <fieldset className="space-y-2">
        <legend className="sr-only">Audience scope</legend>

        {canMessageOrg && (
          <label className="flex items-start gap-3">
            <input
              type="radio"
              name="audience_scope"
              value="organization"
              defaultChecked={defaultScope === "organization"}
              className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
            />
            <span>
              <span className="block text-sm font-semibold text-ink">
                Entire organization
              </span>
              <span className="block text-xs text-muted">
                Every active account — parents, coaches, and staff.
              </span>
            </span>
          </label>
        )}

        <label className="flex items-start gap-3">
          <input
            type="radio"
            name="audience_scope"
            value="coaches"
            defaultChecked={defaultScope === "coaches"}
            className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
          />
          <span>
            <span className="block text-sm font-semibold text-ink">Coaches only</span>
            <span className="block text-xs text-muted">
              Head coaches and assistant coaches across every team.
            </span>
          </span>
        </label>

        <label className="flex items-start gap-3">
          <input
            type="radio"
            name="audience_scope"
            value="custom"
            defaultChecked={defaultScope === "custom"}
            className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
          />
          <span>
            <span className="block text-sm font-semibold text-ink">
              Specific teams or groups
            </span>
            <span className="block text-xs text-muted">
              Choose below. Selections are ignored unless this option is picked.
            </span>
          </span>
        </label>
      </fieldset>

      <div className="mt-5 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
            Teams
          </p>
          {teams.length === 0 ? (
            <p className="text-sm text-muted">No teams yet.</p>
          ) : (
            <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {teams.map((team) => (
                <li key={team.id}>
                  <label className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      name="audience_team_ids"
                      value={team.id}
                      defaultChecked={selectedTeamIds.includes(team.id)}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span className="text-sm text-ink">
                      {team.name}
                      {team.age_division && (
                        <span className="ml-1 text-xs text-muted">
                          {team.age_division}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
            Custom groups
          </p>
          {groups.length === 0 ? (
            <p className="text-sm text-muted">No groups yet.</p>
          ) : (
            <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
              {groups.map((group) => (
                <li key={group.id}>
                  <label className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      name="audience_group_ids"
                      value={group.id}
                      defaultChecked={selectedGroupIds.includes(group.id)}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    <span className="text-sm text-ink">{group.name}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
}
