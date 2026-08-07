import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { changeRole } from "@/app/(portal)/admin/actions";
import { inviteMember, resendInvite, setArchived } from "@/app/(portal)/admin/people/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  DataTable,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui/DataTable";
import { FormField, FormSelect } from "@/components/ui/FormField";
import { getPermissionOverrides, requirePermission } from "@/lib/auth";
import { hasPermission, isAdminRole } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { listTeams } from "@/lib/teams";
import { formatDate, formatPhone } from "@/lib/format";
import { ROLE_LABELS, type Profile, type UserRole } from "@/lib/types";

export const metadata: Metadata = { title: "People & roles" };

const ROLES = Object.keys(ROLE_LABELS) as UserRole[];

/** §8 Coach, parent, and administrator management — including invites. */
export default async function AdminPeoplePage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    role?: string;
    archived?: string;
    invited?: string;
    error?: string;
  }>;
}) {
  const params = await searchParams;
  const actor = await requirePermission("parents.manage");
  const overrides = await getPermissionOverrides();

  const canManageRoles = hasPermission(actor.role, "roles.manage", overrides);
  const showArchived = params.archived === "1";

  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("*")
    .eq("archived", showArchived)
    .order("last_name")
    .order("first_name");

  if (params.role) query = query.eq("role", params.role as UserRole);
  if (params.q) {
    const term = `%${params.q}%`;
    query = query.or(
      `first_name.ilike.${term},last_name.ilike.${term},email.ilike.${term}`,
    );
  }

  const [{ data }, teams] = await Promise.all([query, listTeams()]);
  const people = (data ?? []) as Profile[];

  // A non-super-admin may only hand out roles at or below their own level.
  const assignableRoles = ROLES.filter((role) => {
    if (role === "super_admin") return actor.role === "super_admin";
    if (isAdminRole(role)) return canManageRoles;
    return true;
  });

  return (
    <>
      <PageHeader
        title="People & roles"
        description="Invite coaches and administrators, and manage everyone's access."
        actions={
          <Button
            href={showArchived ? "/admin/people" : "/admin/people?archived=1"}
            variant="ghost"
            size="sm"
          >
            {showArchived ? "Active accounts" : "View deactivated"}
          </Button>
        }
      />

      {params.invited && (
        <Alert tone="success" className="mb-6">
          {params.invited}
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      {/* §8 Invite — the path that makes handing the org over possible */}
      <Card className="mb-6 border-t-4 border-t-primary">
        <h2 className="mb-1 text-lg font-bold text-ink">Invite someone</h2>
        <p className="mb-4 text-sm text-muted">
          Creates their account with the right role and emails them a link to set a
          password. If they already have an account, this just updates their role.
        </p>

        <form action={inviteMember} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <FormField label="First name" name="first_name" required />
          <FormField label="Last name" name="last_name" required />
          <FormField label="Email" name="email" type="email" required />

          <FormSelect label="Role" name="role" required defaultValue="coach">
            {assignableRoles.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </FormSelect>

          <FormSelect
            label="Assign to team"
            name="team_id"
            hint="Optional. Applies to coaches and assistant coaches."
          >
            <option value="">No team</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </FormSelect>

          <div className="flex items-end">
            <Button type="submit" className="w-full">
              Send invite
            </Button>
          </div>
        </form>

        {!canManageRoles && (
          <Alert tone="info" className="mt-4">
            You can invite coaches and parents. Creating administrators requires the
            &ldquo;Change roles and role permissions&rdquo; permission.
          </Alert>
        )}
      </Card>

      <Card className="mb-4">
        <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
          {showArchived && <input type="hidden" name="archived" value="1" />}
          <div className="flex-1">
            <label htmlFor="q" className="block text-xs font-bold uppercase tracking-wide text-muted">
              Search
            </label>
            <input
              id="q"
              type="search"
              name="q"
              defaultValue={params.q ?? ""}
              placeholder="Name or email…"
              className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label htmlFor="role" className="block text-xs font-bold uppercase tracking-wide text-muted">
              Role
            </label>
            <select
              id="role"
              name="role"
              defaultValue={params.role ?? ""}
              className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
            >
              <option value="">All roles</option>
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" size="sm">
            Filter
          </Button>
        </form>
      </Card>

      <DataTable>
        <TableHead columns={["Name", "Email", "Phone", "Role", "Joined", "Actions"]} />
        <TableBody>
          {people.map((person) => {
            const isSelf = person.id === actor.id;
            const targetIsAdmin = isAdminRole(person.role);
            const mayEdit =
              !isSelf && (!targetIsAdmin || actor.role === "super_admin") && canManageRoles;

            return (
              <TableRow key={person.id}>
                <TableCell className="font-medium text-ink">
                  {person.last_name}, {person.first_name}
                  {isSelf && (
                    <span className="ml-2">
                      <Badge tone="info">You</Badge>
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-muted">{person.email}</TableCell>
                <TableCell className="text-muted">
                  {formatPhone(person.phone) || "—"}
                </TableCell>
                <TableCell>
                  <Badge
                    tone={
                      targetIsAdmin
                        ? "primary"
                        : person.role === "coach" || person.role === "assistant_coach"
                          ? "info"
                          : "neutral"
                    }
                  >
                    {ROLE_LABELS[person.role]}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted">
                  {formatDate(person.created_at, "short")}
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-2">
                    {mayEdit ? (
                      <form action={changeRole} className="flex items-center gap-1.5">
                        <input type="hidden" name="profile_id" value={person.id} />
                        <label htmlFor={`role-${person.id}`} className="sr-only">
                          Role for {person.first_name} {person.last_name}
                        </label>
                        <select
                          id={`role-${person.id}`}
                          name="role"
                          defaultValue={person.role}
                          className="rounded-md border border-border px-2 py-1.5 text-xs outline-none focus:border-primary"
                        >
                          {assignableRoles.map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABELS[role]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="text-xs font-semibold text-primary hover:underline"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <span className="text-xs text-muted">
                        {isSelf ? "—" : "Super Admin only"}
                      </span>
                    )}

                    {!isSelf && (
                      <form action={setArchived}>
                        <input type="hidden" name="profile_id" value={person.id} />
                        <input
                          type="hidden"
                          name="archived"
                          value={showArchived ? "false" : "true"}
                        />
                        <button
                          type="submit"
                          className="text-xs font-semibold text-muted hover:text-primary"
                        >
                          {showArchived ? "Reactivate" : "Deactivate"}
                        </button>
                      </form>
                    )}

                    <form action={resendInvite}>
                      <input type="hidden" name="email" value={person.email} />
                      <button
                        type="submit"
                        title="Resend the set-password email"
                        className="text-xs font-semibold text-muted hover:text-primary"
                      >
                        Resend invite
                      </button>
                    </form>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </DataTable>

      {people.length === 0 && (
        <p className="mt-4 text-center text-sm text-muted">No accounts match.</p>
      )}
    </>
  );
}
