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
 * on the right. The slanted red tick picks up the italic lean of the wordmark
 * and gives every page a bit of the brand without shouting.
 * Stacks on mobile so a long title never squeezes the buttons.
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
      <div className="flex gap-3">
        <span
          aria-hidden="true"
          className="brand-slant mt-1 h-8 w-1.5 shrink-0 rounded-sm bg-primary"
        />
        <div>
          <h1 className="text-2xl leading-tight font-bold text-ink sm:text-3xl">
            {title}
          </h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/**
 * HeroBand — a dark, full-bleed welcome strip for the top of a dashboard.
 * Used where a page benefits from a moment of brand before the data starts.
 */
export function HeroBand({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="brand-dark brand-stripes relative mb-6 overflow-hidden rounded-xl px-5 py-6 sm:px-7 sm:py-8">
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {eyebrow && (
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-primary-light">
              {eyebrow}
            </p>
          )}
          <h1 className="mt-1.5 text-2xl leading-tight font-bold text-white sm:text-4xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-2 max-w-xl text-sm text-white/60">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <span aria-hidden="true" className="brand-rule absolute inset-x-0 bottom-0 h-1" />
    </div>
  );
}
