/**
 * BASEBALL OPTIONS — the dropdown choices used across player profiles.
 *
 * Edit here to change what every form offers. Kept out of the components so a
 * new uniform size or position is a one-line change in one file.
 */

export const POSITIONS = [
  "Pitcher",
  "Catcher",
  "First Base",
  "Second Base",
  "Third Base",
  "Shortstop",
  "Left Field",
  "Center Field",
  "Right Field",
  "Designated Hitter",
  "Utility",
] as const;

export const HANDEDNESS = ["Right", "Left", "Switch"] as const;

/** Youth sizing runs small through adult; one list covers both. */
export const UNIFORM_SIZES = [
  "YS",
  "YM",
  "YL",
  "YXL",
  "AS",
  "AM",
  "AL",
  "AXL",
  "A2XL",
] as const;

export const HAT_SIZES = [
  "Youth Adjustable",
  "Adult Adjustable",
  "6 3/4",
  "6 7/8",
  "7",
  "7 1/8",
  "7 1/4",
  "7 3/8",
  "7 1/2",
  "7 5/8",
] as const;

export const GUARDIAN_RELATIONSHIPS = [
  "Mother",
  "Father",
  "Stepmother",
  "Stepfather",
  "Grandparent",
  "Legal Guardian",
  "Other",
] as const;
