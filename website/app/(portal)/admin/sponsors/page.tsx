import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import {
  newSponsor,
  removeSponsor,
  replaceSponsorLogo,
  setSponsorTier,
  toggleSponsor,
} from "@/app/(portal)/admin/actions";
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
  searchParams: Promise<{ created?: string; updated?: string; error?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("sponsors.manage");

  const sponsors = await listSponsors({ includeInactive: true });

  // Same file-input styling as the documents uploader; width set per call site.
  const fileInputClasses =
    "rounded-md border border-border bg-surface px-2 py-1.5 text-xs file:mr-2 file:rounded file:border-0 file:bg-primary file:px-2 file:py-1 file:text-xs file:font-semibold file:text-white";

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
      {params.updated && (
        <Alert tone="success" className="mb-6">
          Sponsor updated.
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
                      <div className="flex min-w-0 items-start gap-3">
                        {sponsor.logo_url && (
                          // Arbitrary hosts + the sponsors bucket — plain <img>,
                          // same reasoning as the public page.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={sponsor.logo_url}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-md border border-border object-contain"
                            loading="lazy"
                          />
                        )}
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

                    {/* Row controls: move tiers or swap the logo without a
                        separate edit page — the client does this from a phone. */}
                    <details className="mt-3 border-t border-border pt-3">
                      <summary className="cursor-pointer text-xs font-semibold text-primary">
                        Change tier or logo
                      </summary>
                      <div className="mt-3 flex flex-wrap items-end gap-4">
                        <form action={setSponsorTier} className="flex items-end gap-2">
                          <input type="hidden" name="sponsor_id" value={sponsor.id} />
                          <label className="block">
                            <span className="block text-xs font-semibold text-ink">Tier</span>
                            <select
                              name="tier"
                              defaultValue={sponsor.tier}
                              className="mt-1 rounded-md border border-border bg-surface px-2 py-1.5 text-xs"
                            >
                              {SPONSOR_TIERS.map((tier) => (
                                <option key={tier.key} value={tier.key}>
                                  {tier.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <Button type="submit" size="sm" variant="ghost">
                            Save
                          </Button>
                        </form>

                        <form
                          action={replaceSponsorLogo}
                          encType="multipart/form-data"
                          className="flex items-end gap-2"
                        >
                          <input type="hidden" name="sponsor_id" value={sponsor.id} />
                          <input type="hidden" name="sponsor_name" value={sponsor.name} />
                          <label className="block">
                            <span className="block text-xs font-semibold text-ink">
                              New logo photo
                            </span>
                            <input
                              type="file"
                              name="logo"
                              accept="image/*"
                              required
                              className={`mt-1 w-full max-w-xs ${fileInputClasses}`}
                            />
                          </label>
                          <Button type="submit" size="sm" variant="ghost">
                            Upload
                          </Button>
                        </form>
                      </div>
                    </details>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Add a sponsor</h2>
          <form action={newSponsor} className="space-y-4" encType="multipart/form-data">
            <FormField label="Business name" name="name" required />
            <FormSelect label="Tier" name="tier" defaultValue="single">
              {SPONSOR_TIERS.map((tier) => (
                <option key={tier.key} value={tier.key}>
                  {tier.label} — {tier.price}
                </option>
              ))}
            </FormSelect>
            <FormField
              label="Website"
              name="website_url"
              placeholder="https://example.com"
            />
            <div>
              <label htmlFor="logo" className="block text-sm font-semibold text-ink">
                Logo photo
              </label>
              <input
                id="logo"
                name="logo"
                type="file"
                accept="image/*"
                className={`mt-1 w-full ${fileInputClasses}`}
              />
              <p className="mt-1 text-xs text-muted">
                Take or choose a photo from your phone — JPG or PNG, up to 5 MB.
              </p>
            </div>
            <FormField
              label="…or paste an image URL"
              name="logo_url"
              hint="Only used if no photo is chosen above."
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
