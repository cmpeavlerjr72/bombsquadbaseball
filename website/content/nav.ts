import type { UserRole } from "@/lib/types";
import type { Permission } from "@/lib/permissions";

/**
 * PORTAL NAVIGATION — the single definition of the signed-in sidebar.
 *
 * Add a page here and it appears for the right roles automatically. Each item
 * declares who may see it; `PortalShell` filters the list before rendering, so
 * a parent never sees an admin link they would only bounce off.
 *
 * Visibility here is convenience, not security — the page itself still calls
 * `requirePermission`, and RLS still guards the data.
 */

export type NavItem = {
  label: string;
  href: string;
  /** Roles that see this item. Omit for "everyone signed in". */
  roles?: UserRole[];
  /** Additionally require this permission. */
  permission?: Permission;
  /** Renders a live count badge (currently only the inbox). */
  badge?: "unread";
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

const STAFF: UserRole[] = ["super_admin", "admin", "coach", "assistant_coach"];
const ADMIN: UserRole[] = ["super_admin", "admin"];

export const portalNav: NavSection[] = [
  {
    title: "My Squad",
    items: [
      { label: "Dashboard", href: "/dashboard" },
      { label: "Calendar", href: "/calendar" },
      { label: "Inbox", href: "/messages", badge: "unread" },
      { label: "My Players", href: "/players", roles: ["parent", "volunteer", ...STAFF] },
      { label: "Documents", href: "/documents" },
      { label: "Payments", href: "/payments" },
      { label: "Team Store", href: "/store" },
      { label: "Registration", href: "/registration" },
    ],
  },
  {
    title: "Coaching",
    items: [
      { label: "My Teams", href: "/coach", roles: STAFF },
      { label: "Attendance", href: "/coach/attendance", roles: STAFF },
      { label: "Evaluations", href: "/coach/evaluations", roles: STAFF, permission: "evaluations.manage" },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Admin Home", href: "/admin", roles: ADMIN },
      { label: "Players", href: "/admin/players", roles: ADMIN, permission: "players.view_all" },
      { label: "Teams", href: "/admin/teams", roles: ADMIN, permission: "teams.manage" },
      { label: "Groups", href: "/admin/groups", roles: ADMIN, permission: "groups.manage" },
      { label: "People", href: "/admin/people", roles: ADMIN, permission: "parents.manage" },
      { label: "Events", href: "/admin/events", roles: STAFF, permission: "events.create" },
      { label: "Announcements", href: "/admin/announcements", roles: STAFF, permission: "announcements.create" },
      { label: "Documents", href: "/admin/documents", roles: STAFF, permission: "documents.manage" },
      { label: "Payments", href: "/admin/payments", roles: ADMIN, permission: "payments.manage" },
      { label: "Registrations", href: "/admin/registrations", roles: ADMIN, permission: "registration.manage" },
      { label: "Store", href: "/admin/store", roles: ADMIN, permission: "store.manage" },
      { label: "Sponsors", href: "/admin/sponsors", roles: ADMIN, permission: "sponsors.manage" },
      { label: "Media", href: "/admin/media", roles: STAFF, permission: "media.manage" },
      { label: "Reports", href: "/admin/reports", roles: ADMIN, permission: "reports.view" },
      { label: "Settings", href: "/admin/settings", roles: ADMIN, permission: "settings.manage" },
    ],
  },
];
