import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { embedUrl, getAlbum, itemUrl } from "@/lib/media";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const album = await getAlbum(slug);
  return {
    title: album?.title ?? "Album",
    description: album?.description ?? undefined,
    robots: { index: true, follow: true },
  };
}

/** §19 A single photo or video album. */
export default async function AlbumPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const album = await getAlbum(slug);
  if (!album) notFound();

  return (
    <>
      <Section tone="dark">
        <SectionHeading
          eyebrow="Gallery"
          title={album.title}
          subtitle={album.description ?? undefined}
        />
      </Section>

      <Section>
        <Link
          href="/media"
          className="mb-6 inline-block text-sm font-semibold text-primary hover:underline"
        >
          ← All albums
        </Link>

        {album.items.length === 0 ? (
          <p className="text-sm text-muted">This album is empty.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {album.items.map((item) => {
              const url = itemUrl(item);
              const embed = item.type === "video" ? embedUrl(url) : null;

              return (
                <li
                  key={item.id}
                  className="overflow-hidden rounded-xl border border-border bg-surface"
                >
                  <div className="aspect-video w-full bg-surface-alt">
                    {embed ? (
                      <iframe
                        src={embed}
                        title={item.caption ?? "Video"}
                        allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture"
                        allowFullScreen
                        className="h-full w-full"
                      />
                    ) : item.type === "video" ? (
                      <video src={url} controls className="h-full w-full object-cover">
                        <track kind="captions" />
                      </video>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={url}
                        alt={item.caption ?? ""}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    )}
                  </div>

                  {item.caption && (
                    <p className="px-4 py-3 text-sm text-muted">{item.caption}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
