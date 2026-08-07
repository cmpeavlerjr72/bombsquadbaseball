import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { saveOrgSettings } from "@/app/(portal)/admin/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { OrgSettings } from "@/lib/types";

export const metadata: Metadata = { title: "Settings" };

/**
 * Organization settings the staff can change without a deploy.
 *
 * Brand colours, the logo, and the site's own contact block live in code
 * (app/globals.css, components/ui/Logo.tsx, content/site.config.ts) — those are
 * design decisions, not day-to-day settings.
 */
export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("settings.manage");

  const supabase = await createClient();
  const { data } = await supabase.from("org_settings").select("*").maybeSingle();
  const settings = data as OrgSettings | null;

  return (
    <>
      <PageHeader
        title="Organization settings"
        description="Details the staff can change without a developer."
      />

      {params.saved && (
        <Alert tone="success" className="mb-6">
          Settings saved.
        </Alert>
      )}

      <form action={saveOrgSettings} className="space-y-6">
        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Organization</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Name"
              name="name"
              required
              defaultValue={settings?.name ?? "Bomb Squad Baseball"}
            />
            <FormField label="Tagline" name="tagline" defaultValue={settings?.tagline ?? ""} />
            <FormField
              label="Contact email"
              name="contact_email"
              type="email"
              defaultValue={settings?.contact_email ?? ""}
            />
            <FormField
              label="Contact phone"
              name="contact_phone"
              type="tel"
              defaultValue={settings?.contact_phone ?? ""}
            />
          </div>
        </Card>

        <Card>
          <h2 className="mb-1 text-lg font-bold text-ink">Age divisions</h2>
          <p className="mb-4 text-sm text-muted">
            A player&apos;s division is their age on this cutoff date, rounded up to
            the next even year — so a 11-year-old plays 12U. Changing this re-ages
            every player the next time their profile is saved.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Cutoff month"
              name="age_cutoff_month"
              type="number"
              defaultValue={String(settings?.age_cutoff_month ?? 4)}
              hint="1–12. USSSA convention is April (4)."
            />
            <FormField
              label="Cutoff day"
              name="age_cutoff_day"
              type="number"
              defaultValue={String(settings?.age_cutoff_day ?? 30)}
              hint="USSSA convention is the 30th."
            />
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/admin/settings/roles"
            className="text-sm font-semibold text-primary hover:underline"
          >
            Role permissions →
          </Link>
          <Button type="submit">Save settings</Button>
        </div>
      </form>
    </>
  );
}
