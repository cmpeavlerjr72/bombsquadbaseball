import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { startThread } from "@/app/(portal)/messages/actions";
import { AudiencePicker } from "@/components/portal/AudiencePicker";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { getPermissionOverrides, requireProfile } from "@/lib/auth";
import { hasPermission, isAdminRole } from "@/lib/permissions";
import { listTeams, listMyCoachedTeams } from "@/lib/teams";
import { listGroups } from "@/lib/groups";

export const metadata: Metadata = { title: "New message" };

/**
 * §13 Compose. A coach sees only their own teams in the picker; an admin sees
 * every team plus the organization-wide option.
 */
export default async function NewMessagePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const profile = await requireProfile();
  const overrides = await getPermissionOverrides();

  if (!hasPermission(profile.role, "messages.initiate", overrides)) {
    return (
      <>
        <PageHeader title="New message" />
        <Alert tone="error">
          You do not have permission to start new conversations. Reply to an
          existing message instead.
        </Alert>
      </>
    );
  }

  const admin = isAdminRole(profile.role);
  const canMessageOrg = hasPermission(profile.role, "messages.message_org", overrides);

  const [teams, groups] = await Promise.all([
    admin ? listTeams() : listMyCoachedTeams(),
    admin ? listGroups() : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title="New message"
        description="Recipients see this in their Bomb Squad inbox and, if they have email notifications on, get a nudge to check it."
      />

      {error && (
        <Alert tone="error" className="mb-6">
          {error}
        </Alert>
      )}

      <form action={startThread} className="space-y-6">
        <Card>
          <div className="space-y-4">
            <FormField label="Subject" name="subject" required />
            <div>
              <label htmlFor="body" className="block text-sm font-semibold text-ink">
                Message <span className="text-primary">*</span>
              </label>
              <textarea
                id="body"
                name="body"
                rows={8}
                required
                className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </Card>

        <AudiencePicker
          teams={teams}
          groups={groups}
          canMessageOrg={canMessageOrg}
        />

        <Card>
          <h2 className="mb-3 text-lg font-bold text-ink">Options</h2>
          <div className="space-y-3">
            {canMessageOrg && (
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  name="announcement_only"
                  className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
                />
                <span>
                  <span className="block text-sm font-semibold text-ink">
                    Announcement only — no replies
                  </span>
                  <span className="block text-xs text-muted">
                    Recipients can read it but cannot reply to the thread.
                  </span>
                </span>
              </label>
            )}

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="notify_sms"
                className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">
                  Also send a text message
                </span>
                <span className="block text-xs text-muted">
                  Urgent only. Goes to recipients who opted in to SMS.
                </span>
              </span>
            </label>
          </div>
        </Card>

        <div className="flex justify-end gap-2">
          <Button href="/messages" variant="ghost">
            Cancel
          </Button>
          <Button type="submit">Send message</Button>
        </div>
      </form>
    </>
  );
}
