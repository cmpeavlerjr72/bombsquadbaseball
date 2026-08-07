import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { PlayerForm } from "@/components/portal/PlayerForm";
import { Alert } from "@/components/ui/Alert";
import { savePlayer } from "@/app/(portal)/players/actions";
import { requireProfile } from "@/lib/auth";
import { getEmergencyContacts, getPlayer } from "@/lib/players";

export const metadata: Metadata = { title: "Edit player" };

export default async function EditPlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  await requireProfile();

  const [player, contacts] = await Promise.all([
    getPlayer(id),
    getEmergencyContacts(id),
  ]);

  if (!player) notFound();

  return (
    <>
      <PageHeader
        title={`Edit ${player.first_name} ${player.last_name}`}
        description="Keep medical details and emergency contacts current — coaches rely on them at tournaments."
      />

      {error && (
        <Alert tone="error" className="mb-6">
          {error}
        </Alert>
      )}

      <PlayerForm
        action={savePlayer}
        player={player}
        emergencyContacts={contacts}
        submitLabel="Save changes"
      />
    </>
  );
}
