import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { archiveGroup, newGroup } from "@/app/(portal)/admin/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, FormTextarea } from "@/components/ui/FormField";
import { requirePermission } from "@/lib/auth";
import { listGroups } from "@/lib/groups";

export const metadata: Metadata = { title: "Custom groups" };

/**
 * §5 Custom Groups — unlimited, and a player or adult can be in as many as
 * needed at once (Pitchers and Tournament Team and Fundraising, all together).
 */
const SUGGESTIONS = [
  "Coaches",
  "Prospects",
  "Tournament Team",
  "Pitchers",
  "Catchers",
  "Volunteers",
  "Board Members",
  "Fundraising Committee",
];

export default async function AdminGroupsPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; error?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("groups.manage");

  const groups = await listGroups({ includeArchived: true });
  const active = groups.filter((group) => !group.archived);

  return (
    <>
      <PageHeader
        title="Custom groups"
        description="Group people any way you need — by position, role, committee, or anything else."
      />

      {params.created && (
        <Alert tone="success" className="mb-6">
          Group created. Add members from the Players screen.
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {active.length === 0 ? (
            <EmptyState
              title="No groups yet"
              description="Create groups like Pitchers, Prospects, or Board Members to message and organise people quickly."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {active.map((group) => (
                <Card key={group.id}>
                  <p className="text-lg font-bold text-ink">{group.name}</p>
                  {group.description && (
                    <p className="mt-1 text-sm text-muted">{group.description}</p>
                  )}
                  <p className="mt-3 text-sm text-muted">
                    {group.player_count} player{group.player_count === 1 ? "" : "s"} ·{" "}
                    {group.profile_count} adult{group.profile_count === 1 ? "" : "s"}
                  </p>
                  <form action={archiveGroup} className="mt-4">
                    <input type="hidden" name="group_id" value={group.id} />
                    <input type="hidden" name="archived" value="true" />
                    <Button type="submit" variant="ghost" size="sm">
                      Archive
                    </Button>
                  </form>
                </Card>
              ))}
            </div>
          )}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Create a group</h2>
          <form action={newGroup} className="space-y-4">
            <FormField
              label="Group name"
              name="name"
              required
              placeholder="Pitchers"
              hint={`Common ones: ${SUGGESTIONS.slice(0, 4).join(", ")}…`}
            />
            <FormTextarea label="Description" name="description" rows={3} />
            <Button type="submit" className="w-full">
              Create group
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
