import Link from "next/link";
import type { ReactNode } from "react";

/**
 * StatCard — the tiles across the top of each dashboard. Optional `href` makes
 * the whole card a link, which is a much bigger tap target on a phone than a
 * "view" link in the corner.
 */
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
  tone?: "default" | "alert";
}) {
  const body = (
    <>
      <p className="text-xs font-bold uppercase tracking-wide text-muted">{label}</p>
      <p
        className={`mt-2 text-3xl font-extrabold tracking-tight ${
          tone === "alert" ? "text-primary" : "text-ink"
        }`}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </>
  );

  const classes =
    "block rounded-xl border border-border bg-surface p-5 shadow-sm transition-colors";

  if (href) {
    return (
      <Link href={href} className={`${classes} hover:border-primary`}>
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
