import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { PlayerForm } from "@/components/portal/PlayerForm";
import { Alert } from "@/components/ui/Alert";
import { addPlayer } from "@/app/(portal)/players/actions";
import { requireProfile } from "@/lib/auth";

export const metadata: Metadata = { title: "Add a player" };

export default async function NewPlayerPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireProfile();
  const { error } = await searchParams;

  return (
    <>
      <PageHeader
        title="Add a player"
        description="You can add as many players as you manage from this one account."
      />

      {error && (
        <Alert tone="error" className="mb-6">
          {error}
        </Alert>
      )}

      <PlayerForm action={addPlayer} submitLabel="Add player" />
    </>
  );
}
