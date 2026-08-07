import { PublicFooter, PublicHeader } from "@/components/layout/PublicChrome";

/**
 * The only pages an anonymous visitor can reach: the sponsor recognition page
 * and the photo/video galleries. Everything else is the members portal.
 */
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
