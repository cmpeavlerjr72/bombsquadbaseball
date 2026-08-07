import { site } from "@/content/site.config";

/**
 * LOGO — placeholder text wordmark. 🔲
 * When the client provides a real logo, replace the markup below with an
 * <Image src="/logo.svg" .../> (drop the asset in /public). This is the ONLY
 * file you need to change to update the logo everywhere.
 */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-lg font-black text-white">
        B
      </span>
      <span className="text-lg font-extrabold uppercase tracking-tight text-ink">
        {site.name}
      </span>
    </span>
  );
}
