import Link from "next/link";
import type { Metadata } from "next";
import { HeroBand } from "@/components/layout/PortalShell";
import { EventRsvpRow } from "@/components/portal/EventRsvpRow";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatCard, StatGrid } from "@/components/ui/StatCard";
import { requireProfile, displayName } from "@/lib/auth";
import { isAdminRole, isStaffRole } from "@/lib/permissions";
import { listMyPlayers } from "@/lib/players";
import { listUpcomingForMyPlayers } from "@/lib/events";
import { listAnnouncements } from "@/lib/announcements";
import { listMyCharges, outstandingTotal } from "@/lib/payments";
import { listOutstandingSignatures } from "@/lib/documents";
import { listMyCoachedTeams } from "@/lib/teams";
import { unreadCount } from "@/lib/messages";
import { formatDate, formatMoney } from "@/lib/format";
import { PLAYER_STATUS_LABELS, ROLE_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * §6 Parent Dashboard, §7 Coach Dashboard.
 *
 * One route that composes the tiles each role should see, rather than three
 * separate URLs — a head coach who is also a parent gets both halves on one
 * screen instead of having to switch context.
 *
 * Everything here is already scoped by RLS, so "parents see only information
 * relevant to their assigned players" is a property of the data layer, not of
 * this page.
 */
export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; updated?: string }>;
}) {
  const params = await searchParams;
  const profile = await requireProfile();
  const staff = isStaffRole(profile.role);
  const admin = isAdminRole(profile.role);

  const [players, upcoming, announcements, charges, unsignedDocs, coachedTeams, unread] =
    await Promise.all([
      listMyPlayers(),
      listUpcomingForMyPlayers(8),
      listAnnouncements(5),
      listMyCharges(),
      listOutstandingSignatures(),
      staff ? listMyCoachedTeams() : Promise.resolve([]),
      unreadCount(),
    ]);

  const balance = outstandingTotal(charges);
  const needsRsvp = upcoming.filter((row) => row.event.rsvp_required && !row.status);

  return (
    <>
      <HeroBand
        eyebrow={ROLE_LABELS[profile.role]}
        title={`Welcome back, ${profile.first_name || displayName(profile)}`}
        subtitle="Your schedule, messages, and everything outstanding in one place."
        actions={
          <>
            {admin && (
              <Button href="/admin" variant="outline" size="sm">
                Admin dashboard
              </Button>
            )}
            <Button href="/calendar" size="sm">
              View calendar
            </Button>
          </>
        }
      />

      {params.error === "forbidden" && (
        <Alert tone="error" className="mb-6">
          You do not have permission to view that page.
        </Alert>
      )}
      {params.updated === "password" && (
        <Alert tone="success" className="mb-6">
          Your password has been updated.
        </Alert>
      )}

      {/* §6 dashboard tiles */}
      <StatGrid>
        <StatCard
          label="Unread messages"
          value={unread}
          href="/messages"
          tone={unread > 0 ? "alert" : "default"}
        />
        <StatCard
          label="Needs RSVP"
          value={needsRsvp.length}
          href="/calendar"
          tone={needsRsvp.length > 0 ? "alert" : "default"}
        />
        <StatCard
          label="Balance due"
          value={formatMoney(balance)}
          href="/payments"
          tone={balance > 0 ? "alert" : "default"}
        />
        <StatCard
          label="Documents to sign"
          value={unsignedDocs.length}
          href="/documents"
          tone={unsignedDocs.length > 0 ? "alert" : "default"}
        />
      </StatGrid>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* §6 Upcoming events + attendance requests, with quick RSVP */}
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">Upcoming</h2>
              <Link href="/calendar" className="text-sm font-semibold text-primary hover:underline">
                Full calendar
              </Link>
            </div>

            {upcoming.length === 0 ? (
              <EmptyState
                title="Nothing scheduled yet"
                description={
                  players.length === 0
                    ? "Add your player to start seeing their practices and games."
                    : "Events will appear here as your coaches add them."
                }
                action={
                  players.length === 0 ? (
                    <Button href="/players/new" size="sm">
                      Add a player
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div>
                {upcoming.map((row) => (
                  <EventRsvpRow
                    key={`${row.event.id}:${row.player_id}`}
                    event={row.event}
                    playerId={row.player_id}
                    playerName={row.player_name}
                    status={row.status}
                    showPlayerName={players.length > 1}
                  />
                ))}
              </div>
            )}
          </Card>

          {/* §6 Organization news */}
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">Announcements</h2>
              {staff && (
                <Link
                  href="/admin/announcements"
                  className="text-sm font-semibold text-primary hover:underline"
                >
                  Post one
                </Link>
              )}
            </div>

            {announcements.length === 0 ? (
              <EmptyState title="No announcements yet" />
            ) : (
              <ul className="divide-y divide-border">
                {announcements.map((announcement) => (
                  <li key={announcement.id} className="py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{announcement.title}</p>
                      {announcement.pinned && <Badge tone="primary">Pinned</Badge>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm text-muted">
                      {announcement.body}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {formatDate(announcement.published_at, "medium")}
                      {announcement.author_name && ` · ${announcement.author_name}`}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {/* §6 Player information + team assignment */}
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-lg font-bold text-ink">My players</h2>
              <Link href="/players" className="text-sm font-semibold text-primary hover:underline">
                Manage
              </Link>
            </div>

            {players.length === 0 ? (
              <EmptyState
                title="No players yet"
                description="Add your child to register them and see their schedule."
                action={
                  <Button href="/players/new" size="sm">
                    Add a player
                  </Button>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {players.map((player) => (
                  <li key={player.id} className="py-3">
                    <Link
                      href={`/players/${player.id}`}
                      className="font-semibold text-ink hover:text-primary"
                    >
                      {player.first_name} {player.last_name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {player.age_division && (
                        <Badge tone="neutral">{player.age_division}</Badge>
                      )}
                      <Badge
                        tone={player.status === "active" ? "success" : "neutral"}
                      >
                        {PLAYER_STATUS_LABELS[player.status]}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {player.teams.length > 0
                        ? player.teams.map((t) => t.name).join(", ")
                        : "Not yet assigned to a team"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* §7 Coach view — only for staff */}
          {staff && coachedTeams.length > 0 && (
            <Card>
              <h2 className="mb-2 text-lg font-bold text-ink">My teams</h2>
              <ul className="divide-y divide-border">
                {coachedTeams.map((team) => (
                  <li key={team.id} className="py-3">
                    <Link
                      href={`/coach/${team.slug}`}
                      className="font-semibold text-ink hover:text-primary"
                    >
                      {team.name}
                    </Link>
                    <p className="text-xs text-muted">
                      {[team.age_division, team.season].filter(Boolean).join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {/* §6 Outstanding payments + required documents */}
          {(balance > 0 || unsignedDocs.length > 0) && (
            <Card>
              <h2 className="mb-3 text-lg font-bold text-ink">Needs your attention</h2>
              <ul className="space-y-3 text-sm">
                {balance > 0 && (
                  <li className="flex items-center justify-between gap-3">
                    <span className="text-muted">
                      {formatMoney(balance)} outstanding
                    </span>
                    <Button href="/payments" size="sm">
                      Pay now
                    </Button>
                  </li>
                )}
                {unsignedDocs.length > 0 && (
                  <li className="flex items-center justify-between gap-3">
                    <span className="text-muted">
                      {unsignedDocs.length} document
                      {unsignedDocs.length === 1 ? "" : "s"} to sign
                    </span>
                    <Button href="/documents" size="sm" variant="ghost">
                      Review
                    </Button>
                  </li>
                )}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
