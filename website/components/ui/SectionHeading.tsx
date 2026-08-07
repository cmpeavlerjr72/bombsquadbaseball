/** Reusable section header with an optional red eyebrow label and subtitle. */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "center",
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "center" | "left";
}) {
  const alignment = align === "center" ? "text-center mx-auto" : "text-left";
  return (
    <div className={`max-w-2xl ${alignment}`}>
      {eyebrow && (
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-primary-light">
          {eyebrow}
        </p>
      )}
      {/* Inherits colour from the section so the same heading works on the
          light and dark grounds without a variant prop. */}
      <h2 className="text-3xl leading-tight font-bold text-current sm:text-5xl">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-4 text-lg text-current/70">{subtitle}</p>
      )}
    </div>
  );
}
