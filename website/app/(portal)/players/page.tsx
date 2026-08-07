import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireProfile } from "@/lib/auth";
import { listMyPlayers } from "@/lib/players";
import { ageInYears, formatDate } from "@/lib/format";
import { PLAYER_STATUS_LABELS } from "@/lib/types";

export const metadata: Metadata = { title: "My players" };

/** §1 One account, many players. This is the family's own roster. */
export default async function MyPlayersPage() {
  await requireProfile();
  const players = await listMyPlayers();

  return (
    <>
      <PageHeader
        title="My players"
        description="Everyone you manage. Add a player to register them for tryouts and teams."
        actions={
          <Button href="/players/new" size="sm">
            Add a player
          </Button>
        }
      />

      {players.length === 0 ? (
        <EmptyState
          title="No players yet"
          description="Add your child's profile to register them, get their schedule, and RSVP to events."
          action={<Button href="/players/new">Add your first player</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {players.map((player) => (
            <Card key={player.id}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/players/${player.id}`}
                    className="text-lg font-bold text-ink hover:text-primary"
                  >
                    {player.first_name} {player.last_name}
                  </Link>
                  <p className="mt-0.5 text-sm text-muted">
                    {formatDate(player.date_of_birth, "long")} ·{" "}
                    {ageInYears(player.date_of_birth)} years old
                  </p>
                </div>
                {player.age_division && <Badge tone="primary">{player.age_division}</Badge>}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <Badge tone={player.status === "active" ? "success" : "neutral"}>
                  {PLAYER_STATUS_LABELS[player.status]}
                </Badge>
                {player.teams.map((team) => (
                  <Badge key={team.id} tone="info">
                    {team.name}
                  </Badge>
                ))}
                {player.teams.length === 0 && (
                  <span className="text-xs text-muted">Not assigned to a team yet</span>
                )}
              </div>

              <div className="mt-4 flex gap-2">
                <Button href={`/players/${player.id}`} variant="ghost" size="sm">
                  View
                </Button>
                <Button href={`/players/${player.id}/edit`} variant="ghost" size="sm">
                  Edit
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
