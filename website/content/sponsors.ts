/**
 * SPONSOR TIERS — the ladder from the client's sponsorship packet.
 *
 * THIS IS THE FILE TO EDIT when a tier's name, price, or benefits change.
 * The public /sponsors page renders these cards verbatim, and the admin
 * sponsor form offers exactly these tiers. A tier's `key` is what gets stored
 * on each sponsor row, so renaming a LABEL is free — changing a KEY needs a
 * migration to remap existing sponsors (see supabase/migrations/0006).
 */

export type SponsorTier = {
  /** Stored on sponsor rows — do not change without a data migration. */
  key: string;
  label: string;
  /** Display string, not math — "$1,000+" and "Any amount" are both fine. */
  price: string;
  benefits: string[];
};

/** Ordered biggest-first; drives grouping and ordering everywhere. */
export const sponsorTiers: SponsorTier[] = [
  {
    key: "team-champion",
    label: "Team Champion",
    price: "$1,000+",
    benefits: [
      "Extra-large logo placement on the team trailer",
      "Featured placement on sponsor banner and signage",
      "Social media recognition",
      "Recognition on organizational materials",
      "Priority sponsor visibility at events",
    ],
  },
  {
    key: "grand-slam",
    label: "Grand Slam Sponsor",
    price: "$800",
    benefits: [
      "Large logo placement on the team trailer",
      "Sponsor recognition on team materials",
      "Social media recognition",
      "Sponsor visibility during organizational events",
      "Large logo on banners and other team materials",
    ],
  },
  {
    key: "triple",
    label: "Triple Sponsor",
    price: "$600",
    benefits: [
      "Medium logo placement on the team trailer",
      "Social media recognition",
      "Recognition within organizational materials",
      "Medium logo on banners and other team materials",
    ],
  },
  {
    key: "double",
    label: "Double Sponsor",
    price: "$400",
    benefits: [
      "Sponsor recognition on select materials",
      "Name recognition within sponsor appreciation posts and materials",
      "Small logo on banners and other team materials",
    ],
  },
  {
    key: "single",
    label: "Single Sponsor",
    price: "$200",
    benefits: [
      "Name recognition within sponsor appreciation posts and materials",
      "Small logo on banners and other team materials",
    ],
  },
  {
    key: "family",
    label: "Family & Player Sponsors",
    price: "Any amount",
    benefits: [
      "Sponsor a player directly",
      "Note which player you'd like to support when contributing",
    ],
  },
];

/** Intro copy for the public "Become a sponsor" section. */
export const sponsorshipIntro =
  "Bomb Squad Baseball actively pursues sponsorships and fundraising opportunities to help offset organizational costs and increase opportunities for players and families. Every sponsorship helps keep costs manageable for our families.";

/** The family/player note shown under the tier cards. */
export const familySponsorshipNote =
  "Family members, friends, and individual supporters are welcome to sponsor a player directly — just mention the player you'd like to support when you reach out.";
