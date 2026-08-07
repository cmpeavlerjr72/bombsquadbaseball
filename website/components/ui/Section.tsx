import { ReactNode } from "react";
import { Container } from "@/components/ui/Container";

/**
 * Section — consistent vertical padding + optional alternating background.
 * `tone`: "default" (white), "alt" (light grey), or "dark" (near-black).
 */
export function Section({
  children,
  tone = "default",
  className = "",
  id,
}: {
  children: ReactNode;
  tone?: "default" | "alt" | "dark";
  className?: string;
  id?: string;
}) {
  const tones = {
    default: "bg-surface text-ink",
    alt: "bg-surface-alt text-ink",
    // Dark sections carry the brand treatment rather than being flat black,
    // and close with the red rule that runs through the rest of the site.
    dark: "brand-dark brand-stripes text-white relative",
  };
  return (
    <section id={id} className={`py-16 sm:py-24 ${tones[tone]} ${className}`}>
      <Container>{children}</Container>
      {tone === "dark" && (
        <span aria-hidden="true" className="brand-rule absolute inset-x-0 bottom-0 h-1" />
      )}
    </section>
  );
}
