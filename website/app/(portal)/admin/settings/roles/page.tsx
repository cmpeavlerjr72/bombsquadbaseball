import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { resetPermissions, savePermissions } from "@/app/(portal)/admin/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getPermissionOverrides, requirePermission } from "@/lib/auth";
import {
  PERMISSIONS,
  effectivePermissions,
  permissionGroups,
} from "@/lib/permissions";
import { ROLE_LABELS, type UserRole } from "@/lib/types";

export const metadata: Metadata = { title: "Role permissions" };

/**
 * §21 "Each role should have customizable permissions."
 *
 * Defaults come from lib/permissions.ts; anything toggled here is stored as an
 * override in the role_permissions table. Super Administrator is deliberately
 * not editable — leaving it adjustable would let an admin lock everyone,
 * including themselves, out of the permission editor.
 */
const EDITABLE_ROLES: UserRole[] = [
  "admin",
  "coach",
  "assistant_coach",
  "parent",
  "volunteer",
];

export default async function RolePermissionsPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; saved?: string; reset?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("roles.manage");

  const selected = (
    EDITABLE_ROLES.includes(params.role as UserRole) ? params.role : "coach"
  ) as UserRole;

  const overrides = await getPermissionOverrides();
  const current = effectivePermissions(selected, overrides);
  const groups = permissionGroups();

  return (
    <>
      <PageHeader
        title="Role permissions"
        description="Fine-tune what each role can do. Changes take effect immediately."
      />

      {params.saved && (
        <Alert tone="success" className="mb-6">
          Permissions saved for {ROLE_LABELS[params.saved as UserRole]}.
        </Alert>
      )}
      {params.reset && (
        <Alert tone="info" className="mb-6">
          {ROLE_LABELS[params.reset as UserRole]} reset to the built-in defaults.
        </Alert>
      )}

      <div className="mb-6 flex flex-wrap gap-2">
        {EDITABLE_ROLES.map((role) => (
          <a
            key={role}
            href={`/admin/settings/roles?role=${role}`}
            aria-current={role === selected ? "page" : undefined}
            className={`rounded-md border px-3 py-2 text-sm font-semibold transition-colors ${
              role === selected
                ? "border-primary bg-primary text-white"
                : "border-border bg-surface text-ink hover:border-primary"
            }`}
          >
            {ROLE_LABELS[role]}
          </a>
        ))}
      </div>

      <Alert tone="info" className="mb-6">
        These flags gate administrative features. What a parent or coach can see
        about individual players is enforced separately in the database, and is
        not affected by anything on this page.
      </Alert>

      <form action={savePermissions}>
        <input type="hidden" name="role" value={selected} />

        <div className="space-y-4">
          {groups.map((group) => (
            <Card key={group.area}>
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-muted">
                {group.area.replace(/_/g, " ")}
              </h2>
              <ul className="space-y-2.5">
                {group.permissions.map((permission) => (
                  <li key={permission}>
                    <label className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        name="permissions"
                        value={permission}
                        defaultChecked={current[permission]}
                        className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]"
                      />
                      <span>
                        <span className="block text-sm text-ink">
                          {PERMISSIONS[permission]}
                        </span>
                        <code className="block text-xs text-muted">{permission}</code>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Button type="submit">Save {ROLE_LABELS[selected]} permissions</Button>
        </div>
      </form>

      <form action={resetPermissions} className="mt-3">
        <input type="hidden" name="role" value={selected} />
        <button
          type="submit"
          className="text-sm font-semibold text-muted hover:text-primary"
        >
          Reset {ROLE_LABELS[selected]} to defaults
        </button>
      </form>
    </>
  );
}
