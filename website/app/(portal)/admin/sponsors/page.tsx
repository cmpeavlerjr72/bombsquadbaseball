import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { newSponsor, removeSponsor, toggleSponsor } from "@/app/(portal)/admin/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, FormSelect, FormTextarea } from "@/components/ui/FormField";
import { requirePermission } from "@/lib/auth";
import { SPONSOR_TIERS, listSponsors, tierLabel } from "@/lib/sponsors";

export const metadata: Metadata = { title: "Sponsors" };

/** §18 Sponsor management — feeds the public recognition page at /sponsors. */
export default async function AdminSponsorsPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; error?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("sponsors.manage");

  const sponsors = await listSponsors({ includeInactive: true });

  return (
    <>
      <PageHeader
        title="Sponsors"
        description="These appear on the public recognition page, grouped by tier."
        actions={
          <Button href="/sponsors" variant="ghost" size="sm">
            View public page
          </Button>
        }
      />

      {params.created && (
        <Alert tone="success" className="mb-6">
          Sponsor added.
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {sponsors.length === 0 ? (
            <EmptyState
              title="No sponsors yet"
              description="Add your first sponsor and they will appear on the public page immediately."
            />
          ) : (
            <ul className="space-y-3">
              {sponsors.map((sponsor) => (
                <li key={sponsor.id}>
                  <Card>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-ink">{sponsor.name}</p>
                          <Badge tone="primary">{tierLabel(sponsor.tier)}</Badge>
                          {!sponsor.active && <Badge tone="neutral">Hidden</Badge>}
                        </div>
                        {sponsor.blurb && (
                          <p className="mt-1 text-sm text-muted">{sponsor.blurb}</p>
                        )}
                        {sponsor.website_url && (
                          <a
                            href={sponsor.website_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 block truncate text-xs text-primary hover:underline"
                          >
                            {sponsor.website_url}
                          </a>
                        )}
                      </div>

                      <div className="flex shrink-0 gap-2">
                        <form action={toggleSponsor}>
                          <input type="hidden" name="sponsor_id" value={sponsor.id} />
                          <input
                            type="hidden"
                            name="active"
                            value={sponsor.active ? "false" : "true"}
                          />
                          <button
                            type="submit"
                            className="text-xs font-semibold text-primary hover:underline"
                          >
                            {sponsor.active ? "Hide" : "Show"}
                          </button>
                        </form>
                        <form action={removeSponsor}>
                          <input type="hidden" name="sponsor_id" value={sponsor.id} />
                          <button
                            type="submit"
                            className="text-xs font-semibold text-muted hover:text-ink"
                          >
                            Delete
                          </button>
                        </form>
                      </div>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Add a sponsor</h2>
          <form action={newSponsor} className="space-y-4">
            <FormField label="Business name" name="name" required />
            <FormSelect label="Tier" name="tier" defaultValue="supporter">
              {SPONSOR_TIERS.map((tier) => (
                <option key={tier.key} value={tier.key}>
                  {tier.label}
                </option>
              ))}
            </FormSelect>
            <FormField
              label="Website"
              name="website_url"
              placeholder="https://example.com"
            />
            <FormField
              label="Logo URL"
              name="logo_url"
              hint="Paste a link to their logo, or upload one to the sponsors storage bucket."
            />
            <FormTextarea label="Short blurb" name="blurb" rows={2} />
            <Button type="submit" className="w-full">
              Add sponsor
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
