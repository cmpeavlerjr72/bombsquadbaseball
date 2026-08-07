import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Sponsor } from "@/lib/types";

/**
 * SPONSORS — requirements §18 (showcase, logos, links, recognition page).
 *
 * Public: the recognition page is readable by anonymous visitors, since the
 * whole point of sponsorship is being seen. Tiers drive display size and
 * ordering on that page.
 */

/** Ordered biggest-first; edit here to change the tier ladder site-wide. */
export const SPONSOR_TIERS = [
  { key: "diamond", label: "Diamond" },
  { key: "gold", label: "Gold" },
  { key: "silver", label: "Silver" },
  { key: "supporter", label: "Supporter" },
] as const;

export function tierLabel(tier: string): string {
  return SPONSOR_TIERS.find((t) => t.key === tier)?.label ?? "Supporter";
}

export function tierRank(tier: string): number {
  const index = SPONSOR_TIERS.findIndex((t) => t.key === tier);
  return index === -1 ? SPONSOR_TIERS.length : index;
}

export async function listSponsors(
  options: { includeInactive?: boolean } = {},
): Promise<Sponsor[]> {
  const supabase = await createClient();

  let query = supabase.from("sponsors").select("*").order("display_order").order("name");
  if (!options.includeInactive) query = query.eq("active", true);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load sponsors: ${error.message}`);

  return (data ?? []).sort((a, b) => {
    const rank = tierRank(a.tier) - tierRank(b.tier);
    if (rank !== 0) return rank;
    if (a.display_order !== b.display_order) return a.display_order - b.display_order;
    return a.name.localeCompare(b.name);
  });
}

/** Sponsors grouped by tier, for the recognition page layout. */
export async function listSponsorsByTier(): Promise<
  { tier: string; label: string; sponsors: Sponsor[] }[]
> {
  const sponsors = await listSponsors();

  return SPONSOR_TIERS.map((tier) => ({
    tier: tier.key,
    label: tier.label,
    sponsors: sponsors.filter((s) => s.tier === tier.key),
  })).filter((group) => group.sponsors.length > 0);
}

export async function createSponsor(input: {
  name: string;
  logo_url?: string | null;
  website_url?: string | null;
  tier?: string;
  blurb?: string | null;
}): Promise<Sponsor> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("sponsors").insert(input).select().single();
  if (error) throw new Error(`Failed to add sponsor: ${error.message}`);
  return data;
}

export async function updateSponsor(
  sponsorId: string,
  input: Partial<Sponsor>,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("sponsors").update(input).eq("id", sponsorId);
  if (error) throw new Error(`Failed to update sponsor: ${error.message}`);
}

export async function deleteSponsor(sponsorId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("sponsors").delete().eq("id", sponsorId);
  if (error) throw new Error(`Failed to remove sponsor: ${error.message}`);
}
