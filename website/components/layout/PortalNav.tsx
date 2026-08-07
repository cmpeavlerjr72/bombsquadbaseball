"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Logo } from "@/components/ui/Logo";
import type { NavSection } from "@/content/nav";

/**
 * PortalNav — the signed-in navigation.
 *
 * Dark chrome, light content: the sidebar and hero bands carry the brand while
 * rosters, tables, and forms stay on white where they are easiest to read.
 * A fixed sidebar on desktop, a slide-over drawer on mobile.
 *
 * Nav items are filtered on the server (see PortalShell), so this component
 * renders what it is given and never needs to know about roles.
 */
export function PortalNav({
  sections,
  unreadCount,
  userName,
  roleLabel,
}: {
  sections: NavSection[];
  unreadCount: number;
  userName: string;
  roleLabel: string;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Lock body scroll behind the open drawer.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const links = (
    <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {sections.map((section) => (
        <div key={section.title}>
          <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-white/40">
            {section.title}
          </p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`group relative flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-all ${
                      active
                        ? "bg-primary text-white shadow-[0_2px_12px_rgba(186,12,47,0.45)]"
                        : "text-white/70 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    {/* Red tick on the active item, echoing the logo's slant. */}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r bg-primary-light"
                      />
                    )}
                    <span>{item.label}</span>
                    {item.badge === "unread" && unreadCount > 0 && (
                      <span
                        className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          active ? "bg-white text-primary" : "bg-primary text-white"
                        }`}
                      >
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const footer = (
    <div className="border-t border-ink-line px-4 py-4">
      <p className="truncate text-sm font-semibold text-white">{userName}</p>
      <p className="text-xs uppercase tracking-wider text-primary-light">{roleLabel}</p>
      <div className="mt-3 flex items-center gap-4 text-xs">
        <Link href="/account" className="font-semibold text-white/70 hover:text-white">
          My account
        </Link>
        <form action="/auth/signout" method="post">
          <button type="submit" className="font-semibold text-white/50 hover:text-white">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <header className="brand-dark sticky top-0 z-30 flex items-center justify-between px-4 py-3 lg:hidden">
        <Link href="/dashboard" aria-label="Dashboard">
          <Logo height={34} priority />
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="relative rounded-md border border-white/20 p-2 text-white"
        >
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
        <span aria-hidden="true" className="brand-rule absolute inset-x-0 bottom-0 h-0.5" />
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <div className="brand-dark brand-stripes absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-line px-4 py-3">
              <Logo height={34} priority />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="rounded-md p-2 text-white/60 hover:text-white"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                  <path d="M4 4l10 10M14 4L4 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            {/* Closing on click rather than on a pathname effect: tapping a
                link is the only way to navigate from in here, and reacting to
                the click directly avoids a cascading re-render. */}
            <div
              className="flex flex-1 flex-col overflow-hidden"
              onClick={() => setOpen(false)}
            >
              {links}
            </div>
            {footer}
          </div>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="brand-dark brand-stripes fixed inset-y-0 left-0 hidden w-64 flex-col lg:flex">
        <div className="relative border-b border-ink-line px-4 py-5">
          <Link href="/dashboard" aria-label="Dashboard">
            <Logo height={38} priority />
          </Link>
        </div>
        {links}
        {footer}
        <span aria-hidden="true" className="brand-rule absolute inset-y-0 right-0 w-0.5" />
      </aside>
    </>
  );
}
