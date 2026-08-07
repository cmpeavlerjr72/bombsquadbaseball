import Link from "next/link";
import type { Metadata } from "next";
import { HeroBand } from "@/components/layout/PortalShell";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { requireAdmin } from "@/lib/auth";
import { listPlayers, listUnassignedPlayers } from "@/lib/players";
import { listTeams } from "@/lib/teams";
import { listGroups } from "@/lib/groups";
import { listAllCharges, outstandingTotal } from "@/lib/payments";
import { listRegistrations } from "@/lib/registration";
import { listUpcomingEvents } from "@/lib/events";
import { formatDate, formatMoney } from "@/lib/format";

export const metadata: Metadata = { title: "Admin" };

/**
 * §8 Administrator Dashboard — the central control panel. Each section of the
 * requirements gets a tile here and a full screen behind it.
 */
export default async function AdminHomePage() {
  await requireAdmin();

  const [players, unassigned, teams, groups, charges, registrations, events] =
    await Promise.all([
      listPlayers(),
      listUnassignedPlayers(),
      listTeams(),
      listGroups(),
      listAllCharges({ status: "unpaid" }),
      listRegistrations({ status: "submitted" }),
      listUpcomingEvents(5),
    ]);

  const balance = outstandingTotal(charges);

  const sections = [
    { label: "Players", href: "/admin/players", hint: `${players.length} total` },
    { label: "Teams", href: "/admin/teams", hint: `${teams.length} active` },
    { label: "Custom groups", href: "/admin/groups", hint: `${groups.length} groups` },
    { label: "People & roles", href: "/admin/people", hint: "Parents, coaches, staff" },
    { label: "Events", href: "/admin/events", hint: "Practices, games, tournaments" },
    { label: "Announcements", href: "/admin/announcements", hint: "Post to the org" },
    { label: "Documents", href: "/admin/documents", hint: "Waivers and forms" },
    { label: "Payments", href: "/admin/payments", hint: "Charges and balances" },
    { label: "Registrations", href: "/admin/registrations", hint: "Approvals and waitlist" },
    { label: "Store", href: "/admin/store", hint: "Apparel and merchandise" },
    { label: "Sponsors", href: "/admin/sponsors", hint: "Recognition page" },
    { label: "Media", href: "/admin/media", hint: "Photo and video albums" },
    { label: "Reports", href: "/admin/reports", hint: "Export rosters and payments" },
    { label: "Settings", href: "/admin/settings", hint: "Organization and roles" },
  ];

  return (
    <>
      <HeroBand
        eyebrow="Administration"
        title="Organization control panel"
        subtitle="Players, teams, events, money, and everyone's access — all from here."
        actions={
          <>
            <Button href="/admin/people" variant="outline" size="sm">
              Invite someone
            </Button>
            <Button href="/admin/events/new" size="sm">
              New event
            </Button>
          </>
        }
      />

      <StatGrid>
        <StatCard label="Players" value={players.length} href="/admin/players" />
        <StatCard
          label="Unassigned"
          value={unassigned.length}
          hint="Awaiting a team"
          href="/admin/players?team=unassigned"
          tone={unassigned.length > 0 ? "alert" : "default"}
        />
        <StatCard
          label="Pending registrations"
          value={registrations.length}
          href="/admin/registrations"
          tone={registrations.length > 0 ? "alert" : "default"}
        />
        <StatCard
          label="Outstanding"
          value={formatMoney(balance)}
          href="/admin/payments"
          tone={balance > 0 ? "alert" : "default"}
        />
      </StatGrid>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-bold text-ink">Manage</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {sections.map((section) => (
              <li key={section.href}>
                <Link
                  href={section.href}
                  className="block rounded-lg border border-border px-4 py-3 transition-colors hover:border-primary"
                >
                  <span className="block text-sm font-semibold text-ink">
                    {section.label}
                  </span>
                  <span className="block text-xs text-muted">{section.hint}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold text-ink">Next up</h2>
          {events.length === 0 ? (
            <p className="text-sm text-muted">Nothing scheduled.</p>
          ) : (
            <ul className="divide-y divide-border">
              {events.map((event) => (
                <li key={event.id} className="py-2.5">
                  <Link
                    href={`/events/${event.id}`}
                    className="text-sm font-semibold text-ink hover:text-primary"
                  >
                    {event.title}
                  </Link>
                  <p className="text-xs text-muted">
                    {formatDate(event.event_date, "medium")}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/admin/events/new"
            className="mt-3 inline-block text-sm font-semibold text-primary hover:underline"
          >
            Create an event
          </Link>
        </Card>
      </div>
    </>
  );
}
