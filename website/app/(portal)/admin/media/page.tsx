import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { addAlbum, addLink, publishAlbum } from "@/app/(portal)/admin/media/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, FormSelect, FormTextarea } from "@/components/ui/FormField";
import { requirePermission } from "@/lib/auth";
import { isAdminRole } from "@/lib/permissions";
import { listAlbums } from "@/lib/media";
import { listMyCoachedTeams, listTeams } from "@/lib/teams";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Media" };

/** §19 Photo and video albums, including per-team albums. */
export default async function AdminMediaPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; error?: string }>;
}) {
  const params = await searchParams;
  const profile = await requirePermission("media.manage");

  const [albums, teams] = await Promise.all([
    listAlbums(),
    isAdminRole(profile.role) ? listTeams() : listMyCoachedTeams(),
  ]);

  return (
    <>
      <PageHeader
        title="Media"
        description="Photo and video galleries. Publish an album to make it visible on the public site."
        actions={
          <Button href="/media" variant="ghost" size="sm">
            View public gallery
          </Button>
        }
      />

      {params.created && (
        <Alert tone="success" className="mb-6">
          Album created. Add photos or video links below, then publish it.
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {albums.length === 0 ? (
            <EmptyState
              title="No albums yet"
              description="Create an album for a tournament or a season and add photos to it."
            />
          ) : (
            albums.map((album) => (
              <Card key={album.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-ink">{album.title}</p>
                      <Badge tone={album.published ? "success" : "neutral"}>
                        {album.published ? "Published" : "Draft"}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {album.item_count} item{album.item_count === 1 ? "" : "s"} ·{" "}
                      {formatDate(album.created_at, "long")}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    {album.published && (
                      <Link
                        href={`/media/${album.slug}`}
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        View
                      </Link>
                    )}
                    <form action={publishAlbum}>
                      <input type="hidden" name="album_id" value={album.id} />
                      <input
                        type="hidden"
                        name="published"
                        value={album.published ? "false" : "true"}
                      />
                      <button
                        type="submit"
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        {album.published ? "Unpublish" : "Publish"}
                      </button>
                    </form>
                  </div>
                </div>

                {/* Adding media by URL keeps this usable before anyone wires up
                    a bulk uploader — YouTube links and hosted images both work. */}
                <form
                  action={addLink}
                  className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end"
                >
                  <input type="hidden" name="album_id" value={album.id} />
                  <div className="flex-1">
                    <label
                      htmlFor={`url-${album.id}`}
                      className="block text-sm font-semibold text-ink"
                    >
                      Add a photo or video by link
                    </label>
                    <input
                      id={`url-${album.id}`}
                      name="external_url"
                      type="url"
                      required
                      placeholder="https://… (image URL or YouTube link)"
                      className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <label htmlFor={`type-${album.id}`} className="sr-only">
                      Type
                    </label>
                    <select
                      id={`type-${album.id}`}
                      name="type"
                      className="rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                    >
                      <option value="photo">Photo</option>
                      <option value="video">Video</option>
                    </select>
                  </div>
                  <Button type="submit" variant="ghost" size="sm">
                    Add
                  </Button>
                </form>
              </Card>
            ))
          )}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Create an album</h2>
          <form action={addAlbum} className="space-y-4">
            <FormField
              label="Title"
              name="title"
              required
              placeholder="Fall Classic 2026"
            />
            <FormTextarea label="Description" name="description" rows={2} />
            <FormSelect label="Team (optional)" name="team_id">
              <option value="">Organization-wide</option>
              {teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </FormSelect>
            <Button type="submit" className="w-full">
              Create album
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
