"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { addMediaItems, createAlbum, updateAlbum } from "@/lib/media";

/** §19 Create an album. */
export async function addAlbum(formData: FormData) {
  const profile = await requirePermission("media.manage");

  const title = String(formData.get("title") ?? "").trim();
  if (!title) {
    redirect(`/admin/media?error=${encodeURIComponent("Give the album a title.")}`);
  }

  await createAlbum({
    title,
    description: String(formData.get("description") ?? "").trim() || null,
    team_id: String(formData.get("team_id") ?? "") || null,
    createdBy: profile.id,
  });

  revalidatePath("/admin/media");
  redirect("/admin/media?created=1");
}

/** Publishing is what makes an album visible to anonymous visitors. */
export async function publishAlbum(formData: FormData) {
  await requirePermission("media.manage");
  const albumId = String(formData.get("album_id") ?? "");
  const published = formData.get("published") === "true";

  if (albumId) await updateAlbum(albumId, { published });

  revalidatePath("/admin/media");
  revalidatePath("/media");
}

export async function addLink(formData: FormData) {
  await requirePermission("media.manage");

  const albumId = String(formData.get("album_id") ?? "");
  const url = String(formData.get("external_url") ?? "").trim();
  const type = String(formData.get("type") ?? "photo") === "video" ? "video" : "photo";

  if (!albumId || !url) redirect("/admin/media");

  await addMediaItems(albumId, [{ type, external_url: url }]);

  revalidatePath("/admin/media");
  revalidatePath("/media");
}
