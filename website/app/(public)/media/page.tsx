import Link from "next/link";
import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/EmptyState";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { listAlbums, itemUrl } from "@/lib/media";
import { formatDate } from "@/lib/format";
import { site } from "@/content/site.config";

export const metadata: Metadata = {
  title: "Photos & video",
  description: `Photo and video galleries from ${site.name} teams, tournaments, and events.`,
  robots: { index: true, follow: true },
};

/** §19 Media — published albums are public; drafts stay staff-only via RLS. */
export default async function MediaPage() {
  const albums = await listAlbums({ publishedOnly: true });

  return (
    <>
      <Section tone="dark">
        <SectionHeading
          eyebrow="Gallery"
          title="Photos & video"
          subtitle="Moments from the field — practices, tournaments, and everything in between."
        />
      </Section>

      <Section>
        {albums.length === 0 ? (
          <EmptyState
            title="No albums yet"
            description="Photo and video galleries will appear here as the season gets going."
          />
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {albums.map((album) => {
              const cover = album.cover_url ?? (album.items[0] ? itemUrl(album.items[0]) : null);

              return (
                <li key={album.id}>
                  <Link
                    href={`/media/${album.slug}`}
                    className="group block overflow-hidden rounded-xl border border-border bg-surface transition-colors hover:border-primary"
                  >
                    <div className="aspect-[4/3] w-full overflow-hidden bg-surface-alt">
                      {cover ? (
                        // Album images live in Supabase Storage on the project's
                        // own domain; a plain <img> keeps this page free of
                        // per-project image config.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cover}
                          alt=""
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm text-muted">
                          No images yet
                        </div>
                      )}
                    </div>

                    <div className="p-4">
                      <p className="font-bold text-ink">{album.title}</p>
                      <p className="mt-0.5 text-sm text-muted">
                        {album.item_count} item{album.item_count === 1 ? "" : "s"} ·{" "}
                        {formatDate(album.created_at, "long")}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
