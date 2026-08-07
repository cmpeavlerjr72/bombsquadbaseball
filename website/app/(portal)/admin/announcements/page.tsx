import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { postAnnouncement } from "@/app/(portal)/admin/actions";
import { AudiencePicker } from "@/components/portal/AudiencePicker";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { getPermissionOverrides, requirePermission } from "@/lib/auth";
import { hasPermission, isAdminRole } from "@/lib/permissions";
import { listAnnouncements } from "@/lib/announcements";
import { listMyCoachedTeams, listTeams } from "@/lib/teams";
import { listGroups } from "@/lib/groups";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Announcements" };

/** §12 Announcements — dashboard, email, and SMS delivery. */
export default async function AdminAnnouncementsPage({
  searchParams,
}: {
  searchParams: Promise<{ posted?: string; notified?: string; error?: string }>;
}) {
  const params = await searchParams;
  const profile = await requirePermission("announcements.create");
  const overrides = await getPermissionOverrides();

  const admin = isAdminRole(profile.role);
  const [announcements, teams, groups] = await Promise.all([
    listAnnouncements(25),
    admin ? listTeams() : listMyCoachedTeams(),
    admin ? listGroups() : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title="Announcements"
        description="One-way notices. Everyone in the audience sees it on their dashboard; email and text are optional."
      />

      {params.posted && (
        <Alert tone="success" className="mb-6">
          Announcement posted
          {params.notified && params.notified !== "0"
            ? ` and sent to ${params.notified} recipient${params.notified === "1" ? "" : "s"}.`
            : "."}
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      <form action={postAnnouncement} className="space-y-6">
        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">New announcement</h2>
          <div className="space-y-4">
            <FormField label="Title" name="title" required />
            <div>
              <label htmlFor="body" className="block text-sm font-semibold text-ink">
                Message <span className="text-primary">*</span>
              </label>
              <textarea
                id="body"
                name="body"
                rows={6}
                required
                className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>
        </Card>

        <AudiencePicker
          teams={teams}
          groups={groups}
          defaultScope="organization"
          canMessageOrg={hasPermission(profile.role, "messages.message_org", overrides)}
        />

        <Card>
          <h2 className="mb-3 text-lg font-bold text-ink">Delivery</h2>
          <div className="space-y-3">
            <label className="flex items-start gap-3">
              <input type="checkbox" name="pinned" className="mt-1 h-4 w-4 accent-[var(--color-primary)]" />
              <span className="text-sm text-ink">
                Pin to the top of everyone&apos;s dashboard
              </span>
            </label>
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="notify_email"
                defaultChecked
                className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
              />
              <span className="text-sm text-ink">Also send by email</span>
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="notify_sms" className="mt-1 h-4 w-4 accent-[var(--color-primary)]" />
              <span>
                <span className="block text-sm text-ink">Also send a text message</span>
                <span className="block text-xs text-muted">
                  Only reaches people who opted in to SMS. Use for rain-outs.
                </span>
              </span>
            </label>
          </div>
        </Card>

        <div className="flex justify-end">
          <Button type="submit">Post announcement</Button>
        </div>
      </form>

      <h2 className="mb-3 mt-10 text-lg font-bold text-ink">Recent</h2>
      {announcements.length === 0 ? (
        <p className="text-sm text-muted">Nothing posted yet.</p>
      ) : (
        <ul className="space-y-3">
          {announcements.map((announcement) => (
            <li key={announcement.id}>
              <Card>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-ink">{announcement.title}</p>
                  {announcement.pinned && <Badge tone="warning">Pinned</Badge>}
                  {announcement.notify_email && <Badge tone="info">Emailed</Badge>}
                  {announcement.notify_sms && <Badge tone="info">Texted</Badge>}
                </div>
                <p className="mt-1 whitespace-pre-line text-sm text-muted">
                  {announcement.body}
                </p>
                <p className="mt-2 text-xs text-muted">
                  {formatDateTime(announcement.published_at)}
                  {announcement.author_name && ` · ${announcement.author_name}`}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
