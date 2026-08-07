import Link from "next/link";
import { ReactNode } from "react";

type Variant = "primary" | "dark" | "outline" | "ghost";
type Size = "md" | "sm";

const variants: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-dark",
  dark: "bg-ink text-white hover:bg-black",
  // For use on dark backgrounds:
  outline: "border border-white/60 text-white hover:bg-white hover:text-ink",
  // Subtle secondary button for light backgrounds:
  ghost:
    "border border-border bg-surface text-ink hover:border-primary hover:text-primary",
};

const sizes: Record<Size, string> = {
  md: "px-5 py-2.5 text-sm",
  sm: "px-3 py-1.5 text-xs",
};

/**
 * Button — renders a Next.js <Link> when `href` is provided, otherwise a <button>.
 * `name`/`value` let a form submit different values from multiple buttons
 * (used by RSVP and accept/decline). Change the look for the whole site by
 * editing the `variants`/`sizes` maps above.
 */
export function Button({
  href,
  children,
  variant = "primary",
  size = "md",
  className = "",
  type,
  name,
  value,
  disabled,
}: {
  href?: string;
  children: ReactNode;
  variant?: Variant;
  size?: Size;
  className?: string;
  type?: "button" | "submit";
  name?: string;
  value?: string;
  disabled?: boolean;
}) {
  const classes = `inline-flex items-center justify-center rounded-md font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${variants[variant]} ${className}`;

  if (href) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type={type ?? "button"}
      name={name}
      value={value}
      disabled={disabled}
      className={classes}
    >
      {children}
    </button>
  );
}
