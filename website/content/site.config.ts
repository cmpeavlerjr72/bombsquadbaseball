/**
 * SITE CONFIG — brand and contact details used across the whole site.
 *
 * THIS IS THE FILE TO EDIT when the client wants to change their name, phone
 * number, address, or social links. Nothing else hard-codes these values.
 *
 * Runtime-editable settings the staff change themselves (age cutoff, org
 * contact email shown to members) live in the `org_settings` table instead —
 * see /admin/settings. This file holds what belongs in the codebase.
 *
 * 🔲 marks placeholders still awaiting the client's real details.
 */

export const site = {
  name: "Bomb Squad Baseball",
  shortName: "Bomb Squad",
  tagline: "Travel baseball built on development, discipline, and family.",
  description:
    "Bomb Squad Baseball — team management portal for players, parents, and coaches. Rosters, schedules, attendance, documents, and payments in one place.",

  /** Canonical public URL. Keep in sync with NEXT_PUBLIC_SITE_URL. */
  domain: "bombsquadnation.com",
  url: "https://bombsquadnation.com",

  // --- Contact (🔲 mailbox not set up yet — confirm with client) ---
  email: "info@bombsquadnation.com",
  phone: "(555) 012-3456",
  address: {
    line1: "123 Grand Slam Way",
    city: "Athens",
    state: "GA",
    zip: "30601",
  },

  // --- Social (🔲 placeholder links) ---
  social: {
    instagram: "https://instagram.com/",
    facebook: "https://facebook.com/",
    x: "https://x.com/",
  },
} as const;

/** Public pages anyone can reach without signing in. */
export const publicNav = [
  { label: "Sponsors", href: "/sponsors" },
  { label: "Photos & Video", href: "/media" },
] as const;
