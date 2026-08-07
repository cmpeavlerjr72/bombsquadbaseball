import type { ReactNode } from "react";
import { PortalNav } from "@/components/layout/PortalNav";
import { portalNav, type NavSection } from "@/content/nav";
import { getPermissionOverrides, requireProfile, displayName } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { unreadCount } from "@/lib/messages";
import { ROLE_LABELS } from "@/lib/types";

/**
 * PortalShell — the frame around every signed-in page.
 *
 * Filters the navigation to what this user may actually reach, then hands the
 * result to the client component that does the mobile drawer. Doing the
 * filtering here keeps roles and permissions on the server, out of the bundle.
 */
export async function PortalShell({ children }: { children: ReactNode }) {
  const profile = await requireProfile();
  const overrides = await getPermissionOverrides();

  const sections: NavSection[] = portalNav
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.roles && !item.roles.includes(profile.role)) return false;
        if (item.permission && !hasPermission(profile.role, item.permission, overrides)) {
          return false;
        }
        return true;
      }),
    }))
    .filter((section) => section.items.length > 0);

  const unread = await unreadCount();

  return (
    <div className="min-h-dvh bg-surface-alt">
      <PortalNav
        sections={sections}
        unreadCount={unread}
        userName={displayName(profile)}
        roleLabel={ROLE_LABELS[profile.role]}
      />
      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}

/**
 * PageHeader — consistent title block for portal pages, with room for actions
 * on the right. Stacks on mobile so a long title never squeezes the buttons.
 */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {title}
        </h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
