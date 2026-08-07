import { PortalShell } from "@/components/layout/PortalShell";

/**
 * Every signed-in route renders inside the portal shell (sidebar on desktop,
 * drawer on mobile). PortalShell also calls requireProfile(), so an
 * unauthenticated request never reaches a page in this group even if the proxy
 * were bypassed.
 */
export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return <PortalShell>{children}</PortalShell>;
}
