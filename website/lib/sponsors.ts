import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { slugify } from "@/lib/format";
import { sponsorTiers } from "@/content/sponsors";
import type { Sponsor } from "@/lib/types";

/**
 * SPONSORS — requirements §18 (showcase, logos, links, recognition page).
 *
 * Public: the recognition page is readable by anonymous visitors, since the
 * whole point of sponsorship is being seen. Tiers drive display size and
 * ordering on that page.
 */

/** The tier ladder lives in content/sponsors.ts — edit names/prices there. */
export const SPONSOR_TIERS = sponsorTiers;

export function tierLabel(tier: string): string {
  return SPONSOR_TIERS.find((t) => t.key === tier)?.label ?? "Sponsor";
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
  const { data, error } = await supabase
    .from("sponsors")
    .insert({ ...input, tier: input.tier || "single" })
    .select()
    .single();
  if (error) throw new Error(`Failed to add sponsor: ${error.message}`);
  return data;
}

// ---------------------------------------------------------------------------
// Logo upload
// ---------------------------------------------------------------------------

const LOGO_MAX_BYTES = 5 * 1024 * 1024; // matches the sponsors bucket limit

/** Mime → extension for the types the sponsors bucket accepts. */
const LOGO_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};

/**
 * Upload a logo photo to the public `sponsors` bucket and return its CDN URL,
 * or a human-readable error to show the admin.
 *
 * Uses the service-role client on purpose: storage RLS on this bucket checks
 * `is_admin()`, but the admin UI is gated on the `sponsors.manage` permission,
 * which an admin may grant to a coach. The action has already authorized the
 * caller; the two checks must not be allowed to diverge.
 *
 * Paths are timestamped and never reused — the bucket has no UPDATE policy,
 * so overwriting an existing object would fail anyway.
 */
export async function uploadSponsorLogo(
  file: File,
  sponsorName: string,
): Promise<{ url: string } | { error: string }> {
  if (file.size > LOGO_MAX_BYTES) {
    return { error: "Logo photos must be 5 MB or smaller." };
  }

  const extension = LOGO_TYPES[file.type];
  if (!extension) {
    return {
      error:
        "That photo format isn't supported — choose a JPG or PNG. " +
        "iPhones convert automatically when you pick from your photo library.",
    };
  }

  const path = `${Date.now()}-${slugify(sponsorName)}.${extension}`;
  const supabase = createAdminClient();
  const { error } = await supabase.storage
    .from("sponsors")
    .upload(path, file, { contentType: file.type, upsert: false });

  if (error) return { error: `Upload failed: ${error.message}` };

  // Public bucket → plain CDN URL, same shape as mediaUrl() in lib/media.ts.
  return { url: `${publicEnv.supabaseUrl}/storage/v1/object/public/sponsors/${path}` };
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
