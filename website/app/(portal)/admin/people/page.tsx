import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { changeRole } from "@/app/(portal)/admin/actions";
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
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDate, formatPhone } from "@/lib/format";
import { ROLE_LABELS, type Profile, type UserRole } from "@/lib/types";

export const metadata: Metadata = { title: "People & roles" };

const ROLES = Object.keys(ROLE_LABELS) as UserRole[];

/** §8 Parent and coach management, §21 assigning roles. */
export default async function AdminPeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string }>;
}) {
  const params = await searchParams;
  await requirePermission("parents.manage");

  const supabase = await createClient();
  let query = supabase
    .from("profiles")
    .select("*")
    .eq("archived", false)
    .order("last_name")
    .order("first_name");

  if (params.role) query = query.eq("role", params.role as UserRole);
  if (params.q) {
    const term = `%${params.q}%`;
    query = query.or(
      `first_name.ilike.${term},last_name.ilike.${term},email.ilike.${term}`,
    );
  }

  const { data } = await query;
  const people = (data ?? []) as Profile[];

  return (
    <>
      <PageHeader
        title="People & roles"
        description="Every account in the organization. Change a role to grant or remove access."
      />

      <Card className="mb-4">
        <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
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
        <TableHead columns={["Name", "Email", "Phone", "Role", "Joined", "Change role"]} />
        <TableBody>
          {people.map((person) => (
            <TableRow key={person.id}>
              <TableCell className="font-medium text-ink">
                {person.last_name}, {person.first_name}
              </TableCell>
              <TableCell className="text-muted">{person.email}</TableCell>
              <TableCell className="text-muted">
                {formatPhone(person.phone) || "—"}
              </TableCell>
              <TableCell>
                <Badge
                  tone={
                    person.role === "super_admin" || person.role === "admin"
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
                <form action={changeRole} className="flex items-center gap-2">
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
                    {ROLES.map((role) => (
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
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </DataTable>

      {people.length === 0 && (
        <p className="mt-4 text-center text-sm text-muted">No accounts match.</p>
      )}
    </>
  );
}
