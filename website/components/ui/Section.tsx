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
    dark: "bg-ink text-white",
  };
  return (
    <section id={id} className={`py-16 sm:py-24 ${tones[tone]} ${className}`}>
      <Container>{children}</Container>
    </section>
  );
}
