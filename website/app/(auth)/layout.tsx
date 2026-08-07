import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { site } from "@/content/site.config";

/**
 * Auth layout — a centred card on the brand's dark ground. Shared by sign in,
 * register, and the password reset screens so they feel like one flow.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-alt">
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex justify-center">
            <Link href="/" aria-label={site.name}>
              <Logo height={72} priority />
            </Link>
          </div>

          <div className="rounded-xl border border-border bg-surface p-6 shadow-sm sm:p-8">
            {children}
          </div>

          <p className="mt-6 text-center text-xs text-muted">
            <Link href="/sponsors" className="hover:text-ink">
              Sponsors
            </Link>
            <span className="mx-2">·</span>
            <Link href="/media" className="hover:text-ink">
              Photos &amp; Video
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
