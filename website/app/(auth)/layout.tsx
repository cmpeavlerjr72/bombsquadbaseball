import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { site } from "@/content/site.config";

/**
 * Auth layout — the first thing anyone sees, so it carries the brand hardest:
 * dark pinstriped ground with the logo above a floating white card. The card
 * itself stays light because it holds forms, and forms are easier on white.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="brand-dark brand-stripes relative flex min-h-dvh flex-col">
      {/* Red band across the top, matching the rule under the portal chrome. */}
      <span aria-hidden="true" className="brand-rule h-1.5 w-full" />

      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-7 flex flex-col items-center">
            <Link href="/" aria-label={site.name}>
              <Logo height={92} priority />
            </Link>
            <p className="mt-4 text-center text-xs font-semibold uppercase tracking-[0.22em] text-white/50">
              Team Portal
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-surface p-6 shadow-2xl sm:p-8">
            {children}
          </div>

          <p className="mt-6 text-center text-xs text-white/40">
            <Link href="/sponsors" className="hover:text-white">
              Sponsors
            </Link>
            <span className="mx-2">·</span>
            <Link href="/media" className="hover:text-white">
              Photos &amp; Video
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
