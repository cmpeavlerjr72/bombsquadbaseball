import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { publicNav, site } from "@/content/site.config";

/**
 * Public header and footer — used only by the handful of pages an anonymous
 * visitor can reach (sponsors and media galleries). The rest of the site is
 * the signed-in portal, which has its own shell.
 */

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
      <Container>
        <div className="flex items-center justify-between gap-4 py-3">
          <Link href="/" aria-label={site.name}>
            <Logo height={44} priority />
          </Link>

          <nav className="hidden items-center gap-6 sm:flex" aria-label="Main">
            {publicNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-sm font-semibold text-ink hover:text-primary"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Button href="/login" variant="ghost" size="sm">
              Sign in
            </Button>
            <Button href="/register" size="sm">
              Register
            </Button>
          </div>
        </div>
      </Container>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-border bg-ink text-white">
      <Container>
        <div className="flex flex-col gap-6 py-10 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            {/* Light-ink wordmark: the dark-ink one would vanish on this ground. */}
            <Logo variant="wordmark" onDark height={44} />
            <p className="mt-3 text-sm text-white/70">{site.tagline}</p>
          </div>

          <div className="text-sm text-white/70">
            <p className="font-semibold text-white">Contact</p>
            <p className="mt-2">
              <a href={`mailto:${site.email}`} className="hover:text-white">
                {site.email}
              </a>
            </p>
            <p>
              <a href={`tel:${site.phone.replace(/\D/g, "")}`} className="hover:text-white">
                {site.phone}
              </a>
            </p>
          </div>

          <div className="text-sm text-white/70">
            <p className="font-semibold text-white">Members</p>
            <p className="mt-2">
              <Link href="/login" className="hover:text-white">
                Sign in
              </Link>
            </p>
            <p>
              <Link href="/register" className="hover:text-white">
                Create an account
              </Link>
            </p>
          </div>
        </div>

        <div className="border-t border-white/10 py-5 text-xs text-white/50">
          © {new Date().getFullYear()} {site.name}. All rights reserved.
        </div>
      </Container>
    </footer>
  );
}
