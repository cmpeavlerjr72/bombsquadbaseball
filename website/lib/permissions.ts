/**
 * PERMISSIONS — requirements §21 ("Each role should have customizable
 * permissions").
 *
 * This file is the source of truth for WHAT permissions exist and what each
 * role gets by DEFAULT. Admins can override any of these from
 * /admin/settings/roles; overrides are stored in the `role_permissions` table
 * and layered on top of the defaults below.
 *
 * To add a capability to the app:
 *   1. add a key to PERMISSIONS here,
 *   2. give it a default per role in ROLE_DEFAULTS,
 *   3. guard the server action / page with `requirePermission(...)`.
 * It then appears in the admin role editor automatically.
 */

import type { UserRole } from "@/lib/types";

export const PERMISSIONS = {
  "players.view_all": "View all players in the organization",
  "players.edit_all": "Edit any player profile",
  "players.assign": "Assign players to teams and groups",
  "teams.manage": "Create, edit, and archive teams",
  "groups.manage": "Create and manage custom groups",
  "coaches.manage": "Add and remove coaches",
  "parents.manage": "Manage parent/guardian accounts",
  "events.create": "Create events",
  "events.manage_all": "Edit or delete any event in the organization",
  "attendance.view": "View attendance",
  "attendance.export": "Export attendance",
  "evaluations.manage": "Create and view player evaluations",
  "announcements.create": "Post announcements",
  "messages.initiate": "Start new message threads",
  "messages.message_org": "Message the entire organization",
  "messages.message_team": "Message assigned teams",
  "documents.manage": "Upload and manage documents",
  "payments.view_all": "View all payments and balances",
  "payments.manage": "Create charges and manage payments",
  "registration.manage": "Manage registration forms and approvals",
  "store.manage": "Manage the online store",
  "sponsors.manage": "Manage sponsors",
  "media.manage": "Manage photo and video galleries",
  "reports.view": "Generate and export reports",
  "settings.manage": "Edit organization settings",
  "roles.manage": "Change roles and role permissions",
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const ALL_PERMISSIONS = Object.keys(PERMISSIONS) as Permission[];

/** Every permission, granted. */
function all(): Record<Permission, boolean> {
  return Object.fromEntries(ALL_PERMISSIONS.map((p) => [p, true])) as Record<
    Permission,
    boolean
  >;
}

/** Every permission, denied — then switch on the ones this role should have. */
function none(granted: Permission[] = []): Record<Permission, boolean> {
  const base = Object.fromEntries(
    ALL_PERMISSIONS.map((p) => [p, false]),
  ) as Record<Permission, boolean>;
  for (const p of granted) base[p] = true;
  return base;
}

/**
 * Default permission matrix.
 *
 * Coaches deliberately do NOT get `players.view_all` — a coach sees the
 * players on their own teams, which the database enforces through RLS
 * regardless of what this matrix says. These flags gate the admin-side
 * features layered on top of that.
 */
export const ROLE_DEFAULTS: Record<UserRole, Record<Permission, boolean>> = {
  super_admin: all(),

  // Everything except the ability to rewrite the permission system itself.
  admin: { ...all(), "roles.manage": false },

  coach: none([
    "events.create",
    "attendance.view",
    "attendance.export",
    "evaluations.manage",
    "announcements.create",
    "messages.initiate",
    "messages.message_team",
    "media.manage",
  ]),

  assistant_coach: none([
    "attendance.view",
    "evaluations.manage",
    "messages.initiate",
    "messages.message_team",
  ]),

  // Parents get no administrative permissions at all. What they can see and do
  // for their own children is handled by RLS, not by this matrix.
  parent: none(),

  volunteer: none(),
};

/**
 * Resolve one permission for a role, applying admin overrides over defaults.
 * `overrides` comes from the role_permissions table.
 */
export function hasPermission(
  role: UserRole,
  permission: Permission,
  overrides?: Map<string, boolean>,
): boolean {
  const override = overrides?.get(`${role}:${permission}`);
  if (override !== undefined) return override;
  return ROLE_DEFAULTS[role]?.[permission] ?? false;
}

/** The full effective matrix for a role — used by the admin role editor. */
export function effectivePermissions(
  role: UserRole,
  overrides?: Map<string, boolean>,
): Record<Permission, boolean> {
  const result = {} as Record<Permission, boolean>;
  for (const p of ALL_PERMISSIONS) {
    result[p] = hasPermission(role, p, overrides);
  }
  return result;
}

/** Roles that belong to the staff side of the app. */
export const STAFF_ROLES: UserRole[] = [
  "super_admin",
  "admin",
  "coach",
  "assistant_coach",
];

export const ADMIN_ROLES: UserRole[] = ["super_admin", "admin"];

export function isAdminRole(role: UserRole): boolean {
  return ADMIN_ROLES.includes(role);
}

export function isStaffRole(role: UserRole): boolean {
  return STAFF_ROLES.includes(role);
}

/** Group permissions by their prefix so the admin editor can section them. */
export function permissionGroups(): { area: string; permissions: Permission[] }[] {
  const byArea = new Map<string, Permission[]>();
  for (const p of ALL_PERMISSIONS) {
    const area = p.split(".")[0];
    const list = byArea.get(area) ?? [];
    list.push(p);
    byArea.set(area, list);
  }
  return [...byArea.entries()].map(([area, permissions]) => ({
    area,
    permissions,
  }));
}
