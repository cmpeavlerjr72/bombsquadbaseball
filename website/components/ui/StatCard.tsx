import Link from "next/link";
import type { ReactNode } from "react";

/**
 * StatCard — the tiles across the top of each dashboard.
 *
 * A coloured top rule and a large display numeral give the row some life
 * without turning the data itself into decoration. `tone="alert"` marks the
 * tiles that need action (unpaid balance, unanswered RSVPs) so the eye lands
 * on them first.
 *
 * `href` makes the whole card a link — a much bigger tap target on a phone
 * than a "view" link tucked in the corner.
 */
const tones = {
  default: { rule: "bg-ink/15", value: "text-ink" },
  alert: { rule: "brand-rule", value: "text-primary" },
  good: { rule: "bg-emerald-500", value: "text-emerald-700" },
};

export function StatCard({
  label,
  value,
  hint,
  href,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
  tone?: keyof typeof tones;
}) {
  const t = tones[tone];

  const body = (
    <>
      <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${t.rule}`} />
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">
        {label}
      </p>
      <p className={`font-display mt-2 text-3xl leading-none font-bold sm:text-4xl ${t.value}`}>
        {value}
      </p>
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </>
  );

  const classes =
    "relative block overflow-hidden rounded-xl border border-border bg-surface p-5 shadow-sm transition-all";

  if (href) {
    return (
      <Link
        href={href}
        className={`${classes} hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md`}
      >
        {body}
      </Link>
    );
  }
  return <div className={classes}>{body}</div>;
}

/** Responsive grid wrapper so every dashboard's tile row lines up the same. */
export function StatGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">{children}</div>
  );
}
