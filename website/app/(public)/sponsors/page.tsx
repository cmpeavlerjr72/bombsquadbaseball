import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { EmptyState } from "@/components/ui/EmptyState";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { listSponsorsByTier } from "@/lib/sponsors";
import { site } from "@/content/site.config";
import {
  familySponsorshipNote,
  sponsorTiers,
  sponsorshipIntro,
} from "@/content/sponsors";

export const metadata: Metadata = {
  title: "Our sponsors",
  description: `The businesses and families who make ${site.name} possible.`,
  // Public page — this one should be indexed, unlike the portal.
  robots: { index: true, follow: true },
};

/** §18 Sponsor showcase and recognition page. */
export default async function SponsorsPage() {
  const tiers = await listSponsorsByTier();

  return (
    <>
      <Section tone="dark">
        <SectionHeading
          eyebrow="Thank you"
          title="Our sponsors"
          subtitle={`Every practice, tournament, and uniform is made possible by the businesses and families below. Please support the people who support ${site.shortName}.`}
        />
      </Section>

      <Section>
        {tiers.length === 0 ? (
          <EmptyState
            title="Sponsors coming soon"
            description={`Interested in sponsoring ${site.shortName}? Get in touch at ${site.email}.`}
          />
        ) : (
          <div className="space-y-14">
            {tiers.map((tier) => (
              <div key={tier.tier}>
                <h2 className="mb-6 text-center text-sm font-bold uppercase tracking-widest text-primary">
                  {tier.label}
                </h2>

                <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
                  {tier.sponsors.map((sponsor) => {
                    const inner = (
                      <>
                        {sponsor.logo_url ? (
                          // Sponsor logos come from arbitrary hosts, so a plain
                          // <img> avoids maintaining a remotePatterns allowlist
                          // every time a new sponsor signs on.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={sponsor.logo_url}
                            alt={sponsor.name}
                            className="max-h-20 w-auto object-contain"
                            loading="lazy"
                          />
                        ) : (
                          <span className="text-lg font-extrabold text-ink">
                            {sponsor.name}
                          </span>
                        )}
                        {sponsor.blurb && (
                          <span className="mt-2 block text-center text-xs text-muted">
                            {sponsor.blurb}
                          </span>
                        )}
                      </>
                    );

                    return (
                      <li key={sponsor.id}>
                        {sponsor.website_url ? (
                          <a
                            href={sponsor.website_url}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            className="flex h-full flex-col items-center justify-center rounded-xl border border-border bg-surface p-6 transition-colors hover:border-primary"
                          >
                            {inner}
                          </a>
                        ) : (
                          <div className="flex h-full flex-col items-center justify-center rounded-xl border border-border bg-surface p-6">
                            {inner}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Tier cards — copy comes from content/sponsors.ts, edit it there. */}
      <Section tone="alt">
        <Container>
          <SectionHeading
            eyebrow="Join the team"
            title="Become a sponsor"
            subtitle={sponsorshipIntro}
          />

          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {sponsorTiers.map((tier) => (
              <li
                key={tier.key}
                className="flex h-full flex-col rounded-xl border border-border bg-surface p-6"
              >
                <h3 className="text-sm font-bold uppercase tracking-widest text-primary">
                  {tier.label}
                </h3>
                <p className="mt-1 text-3xl font-extrabold tracking-tight text-ink">
                  {tier.price}
                </p>
                <ul className="mt-4 space-y-2 text-sm text-muted">
                  {tier.benefits.map((benefit) => (
                    <li key={benefit} className="flex gap-2">
                      <span aria-hidden className="mt-0.5 text-primary">
                        ✓
                      </span>
                      {benefit}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>

          <div className="mt-10 text-center">
            <p className="mx-auto max-w-2xl text-sm text-muted">{familySponsorshipNote}</p>
            <a
              href={`mailto:${site.email}?subject=Sponsorship`}
              className="mt-6 inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-dark"
            >
              Email us about sponsorship
            </a>
          </div>
        </Container>
      </Section>
    </>
  );
}
