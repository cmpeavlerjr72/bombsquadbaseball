/**
 * FORMAT — shared display helpers.
 *
 * Every date, time, and dollar amount in the app goes through here so the
 * whole site reads consistently and a format change happens in one place.
 *
 * Dates from Postgres `date` columns arrive as "YYYY-MM-DD" with no timezone.
 * Passing that straight to `new Date()` parses it as UTC midnight, which shows
 * as the previous day for anyone in a negative offset — a real bug for a
 * schedule. `parseDateOnly` avoids it by constructing a local date.
 */

/** Parse a "YYYY-MM-DD" column into a local-midnight Date. */
export function parseDateOnly(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month ?? 1) - 1, day ?? 1);
}

const DATE_FORMATS: Record<string, Intl.DateTimeFormatOptions> = {
  full: { weekday: "long", month: "long", day: "numeric", year: "numeric" },
  long: { month: "long", day: "numeric", year: "numeric" },
  medium: { weekday: "short", month: "short", day: "numeric" },
  short: { month: "numeric", day: "numeric", year: "2-digit" },
};

export function formatDate(
  value: string | null | undefined,
  style: keyof typeof DATE_FORMATS = "long",
): string {
  if (!value) return "";
  const date = value.includes("T") ? new Date(value) : parseDateOnly(value);
  return date.toLocaleDateString("en-US", DATE_FORMATS[style]);
}

/** "18:30:00" → "6:30 PM" */
export function formatTime(value: string | null | undefined): string {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  const date = new Date();
  date.setHours(hours ?? 0, minutes ?? 0, 0, 0);
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** A timestamptz rendered as "Mar 3, 2026 at 6:30 PM". */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return `${date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })} at ${date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })}`;
}

/** "2 hours ago" / "just now" — for inbox and activity lists. */
export function formatRelative(value: string | null | undefined): string {
  if (!value) return "";
  const then = new Date(value).getTime();
  const seconds = Math.round((Date.now() - then) / 1000);

  if (seconds < 60) return "just now";
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["minute", 60],
    ["hour", 3600],
    ["day", 86400],
    ["week", 604800],
    ["month", 2592000],
    ["year", 31536000],
  ];

  const formatter = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  let chosen: [Intl.RelativeTimeFormatUnit, number] = units[0];
  for (const unit of units) {
    if (seconds >= unit[1]) chosen = unit;
  }
  return formatter.format(-Math.round(seconds / chosen[1]), chosen[0]);
}

/** Cents → "$125.00". All money is stored in cents; never use floats. */
export function formatMoney(cents: number | null | undefined): string {
  const value = (cents ?? 0) / 100;
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}

/** Parse a user-typed "125.00" or "$125" into cents. */
export function parseMoneyToCents(input: string): number {
  const cleaned = input.replace(/[^0-9.]/g, "");
  const value = Number.parseFloat(cleaned);
  if (Number.isNaN(value)) return 0;
  return Math.round(value * 100);
}

/** "5551234567" → "(555) 123-4567", leaving anything unusual untouched. */
export function formatPhone(value: string | null | undefined): string {
  if (!value) return "";
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) {
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 11 && digits.startsWith("1")) {
    return `(${digits.slice(1, 4)}) ${digits.slice(4, 7)}-${digits.slice(7)}`;
  }
  return value;
}

export function initials(first: string, last: string): string {
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || "?";
}

export function fullName(
  person: { first_name: string; last_name: string } | null | undefined,
): string {
  if (!person) return "";
  return `${person.first_name} ${person.last_name}`.trim();
}

/** URL-safe slug from a display name. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Today as "YYYY-MM-DD" in local time — the format date columns expect. */
export function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * A player's baseball age division, mirroring compute_age_division() in SQL.
 * Used when we need the value before the database round-trip (registration
 * previews); the stored `players.age_division` is authoritative elsewhere.
 */
export function ageDivision(
  dateOfBirth: string,
  cutoffMonth = 4,
  cutoffDay = 30,
): string | null {
  if (!dateOfBirth) return null;
  const dob = parseDateOnly(dateOfBirth);
  const now = new Date();

  let cutoff = new Date(now.getFullYear(), cutoffMonth - 1, cutoffDay);
  if (now < cutoff) {
    cutoff = new Date(now.getFullYear() - 1, cutoffMonth - 1, cutoffDay);
  }

  let age = cutoff.getFullYear() - dob.getFullYear();
  const monthDiff = cutoff.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && cutoff.getDate() < dob.getDate())) {
    age -= 1;
  }
  if (age < 4) return null;

  const division = Math.min(age + (age % 2), 18);
  return `${division}U`;
}

/** Calendar age in years, for display next to a date of birth. */
export function ageInYears(dateOfBirth: string): number {
  const dob = parseDateOnly(dateOfBirth);
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

/** Bytes → "2.4 MB", for document and attachment lists. */
export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes) return "";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size < 10 && unit > 0 ? size.toFixed(1) : Math.round(size)} ${units[unit]}`;
}
