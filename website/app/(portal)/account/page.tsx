import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { saveAccount } from "@/app/(portal)/account/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { requireProfile } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  const flags = await searchParams;
  const profile = await requireProfile();

  return (
    <>
      <PageHeader
        title="My account"
        description="Your details and how we reach you."
        actions={<Badge tone="primary">{ROLE_LABELS[profile.role]}</Badge>}
      />

      {flags.saved && (
        <Alert tone="success" className="mb-6">
          Saved.
        </Alert>
      )}
      {flags.error && (
        <Alert tone="error" className="mb-6">
          {flags.error}
        </Alert>
      )}

      <form action={saveAccount} className="space-y-6">
        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Your details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="First name"
              name="first_name"
              required
              defaultValue={profile.first_name}
            />
            <FormField
              label="Last name"
              name="last_name"
              required
              defaultValue={profile.last_name}
            />
            <FormField
              label="Mobile phone"
              name="phone"
              type="tel"
              defaultValue={profile.phone ?? ""}
            />
            <div>
              <p className="block text-sm font-semibold text-ink">Email</p>
              <p className="mt-1 rounded-md border border-border bg-surface-alt px-3 py-2 text-sm text-muted">
                {profile.email}
              </p>
              <p className="mt-1 text-xs text-muted">
                Contact an administrator to change your sign-in email.
              </p>
            </div>
          </div>
        </Card>

        {/* §12/§13 notification preferences */}
        <Card>
          <h2 className="mb-1 text-lg font-bold text-ink">Notifications</h2>
          <p className="mb-4 text-sm text-muted">
            Messages always arrive in your Bomb Squad inbox. These control whether
            we also nudge you elsewhere.
          </p>

          <div className="space-y-3">
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="email_notifications"
                defaultChecked={profile.email_notifications}
                className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">Email me</span>
                <span className="block text-xs text-muted">
                  Announcements, schedule changes, and new inbox messages.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="sms_opt_in"
                defaultChecked={profile.sms_opt_in}
                className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>
                <span className="block text-sm font-semibold text-ink">
                  Text me urgent updates
                </span>
                <span className="block text-xs text-muted">
                  Rain-outs and last-minute changes only. Requires a mobile number.
                </span>
              </span>
            </label>
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/account/calendar-sync"
            className="text-sm font-semibold text-primary hover:underline"
          >
            Calendar sync settings
          </Link>
          <Button type="submit">Save changes</Button>
        </div>
      </form>
    </>
  );
}
