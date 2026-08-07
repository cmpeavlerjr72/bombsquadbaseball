import "server-only";

import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { slugify } from "@/lib/format";
import type { MediaAlbum, MediaItem } from "@/lib/types";

/**
 * MEDIA — requirements §19 (photo galleries, video galleries, team albums).
 *
 * The `media` bucket is public, so album images resolve to plain CDN URLs with
 * no signing round-trip — galleries load fast on a phone. Anything sensitive
 * does not belong here; private files go in the `documents` bucket instead.
 *
 * Unpublished albums are staff-only, which lets a coach stage a gallery before
 * it goes live on the public site.
 */

export type AlbumWithItems = MediaAlbum & { items: MediaItem[]; item_count: number };

/** Public URL for a file in the media bucket. */
export function mediaUrl(filePath: string): string {
  return `${publicEnv.supabaseUrl}/storage/v1/object/public/media/${filePath}`;
}

/** Resolve an item to a displayable URL, whether uploaded or externally hosted. */
export function itemUrl(item: MediaItem): string {
  if (item.external_url) return item.external_url;
  return item.file_path ? mediaUrl(item.file_path) : "";
}

export async function listAlbums(
  options: { publishedOnly?: boolean; teamId?: string } = {},
): Promise<AlbumWithItems[]> {
  const supabase = await createClient();

  let query = supabase
    .from("media_albums")
    .select("*, media_items ( * )")
    .order("created_at", { ascending: false });

  if (options.publishedOnly) query = query.eq("published", true);
  if (options.teamId) query = query.eq("team_id", options.teamId);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load albums: ${error.message}`);

  type Row = MediaAlbum & { media_items: MediaItem[] };

  return ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { media_items, ...album } = row;
    const items = [...media_items].sort((a, b) => a.display_order - b.display_order);
    return { ...album, items, item_count: items.length };
  });
}

export async function getAlbum(idOrSlug: string): Promise<AlbumWithItems | null> {
  const supabase = await createClient();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(idOrSlug);

  const { data } = await supabase
    .from("media_albums")
    .select("*, media_items ( * )")
    .eq(isUuid ? "id" : "slug", idOrSlug)
    .maybeSingle();

  if (!data) return null;
  const row = data as unknown as MediaAlbum & { media_items: MediaItem[] };
  const { media_items, ...album } = row;
  const items = [...media_items].sort((a, b) => a.display_order - b.display_order);
  return { ...album, items, item_count: items.length };
}

export async function createAlbum(input: {
  title: string;
  description?: string | null;
  team_id?: string | null;
  published?: boolean;
  createdBy: string;
}): Promise<MediaAlbum> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("media_albums")
    .insert({
      title: input.title,
      description: input.description ?? null,
      team_id: input.team_id ?? null,
      published: input.published ?? false,
      slug: slugify(input.title) || "album",
      created_by: input.createdBy,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create album: ${error.message}`);
  return data;
}

export async function updateAlbum(
  albumId: string,
  input: Partial<MediaAlbum>,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("media_albums").update(input).eq("id", albumId);
  if (error) throw new Error(`Failed to update album: ${error.message}`);
}

export async function deleteAlbum(albumId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("media_albums").delete().eq("id", albumId);
  if (error) throw new Error(`Failed to delete album: ${error.message}`);
}

export async function addMediaItems(
  albumId: string,
  items: {
    type: "photo" | "video";
    file_path?: string | null;
    external_url?: string | null;
    caption?: string | null;
  }[],
): Promise<void> {
  if (items.length === 0) return;
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("media_items")
    .select("display_order")
    .eq("album_id", albumId)
    .order("display_order", { ascending: false })
    .limit(1);

  const start = (existing?.[0]?.display_order ?? -1) + 1;

  const { error } = await supabase.from("media_items").insert(
    items.map((item, index) => ({
      album_id: albumId,
      type: item.type,
      file_path: item.file_path ?? null,
      external_url: item.external_url ?? null,
      caption: item.caption ?? null,
      display_order: start + index,
    })),
  );

  if (error) throw new Error(`Failed to add media: ${error.message}`);
}

export async function deleteMediaItem(itemId: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("media_items").delete().eq("id", itemId);
  if (error) throw new Error(`Failed to remove item: ${error.message}`);
}

/**
 * Turn a YouTube or Vimeo watch link into an embeddable one so video albums
 * play inline instead of bouncing the visitor off the site.
 */
export function embedUrl(url: string): string | null {
  const youtube = url.match(
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/,
  );
  if (youtube) return `https://www.youtube.com/embed/${youtube[1]}`;

  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;

  return null;
}
