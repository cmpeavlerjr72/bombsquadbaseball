"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { archiveDocument, createDocument } from "@/lib/documents";
import { parseAudienceForm } from "@/lib/audiences";
import { slugify } from "@/lib/format";
import type { DocumentCategory } from "@/lib/types";

const MAX_BYTES = 25 * 1024 * 1024;

/**
 * §14 Upload a document.
 *
 * The file goes to the private `documents` bucket; the row records where it
 * landed plus who may see it. Path is `<category>/<timestamp>-<slug>` so two
 * uploads with the same filename never collide.
 */
export async function uploadDocument(formData: FormData) {
  const profile = await requirePermission("documents.manage");

  const file = formData.get("file");
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "other") as DocumentCategory;

  if (!(file instanceof File) || file.size === 0) {
    redirect(`/admin/documents?error=${encodeURIComponent("Choose a file to upload.")}`);
  }
  if (!title) {
    redirect(`/admin/documents?error=${encodeURIComponent("Give the document a title.")}`);
  }
  if (file.size > MAX_BYTES) {
    redirect(`/admin/documents?error=${encodeURIComponent("Files must be 25 MB or smaller.")}`);
  }

  const supabase = await createClient();
  const extension = file.name.includes(".") ? file.name.split(".").pop() : "pdf";
  const path = `${category}/${Date.now()}-${slugify(title)}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(path, file, { contentType: file.type || undefined, upsert: false });

  if (uploadError) {
    redirect(
      `/admin/documents?error=${encodeURIComponent(`Upload failed: ${uploadError.message}`)}`,
    );
  }

  await createDocument(
    {
      title,
      description: String(formData.get("description") ?? "").trim() || null,
      category,
      file_path: path,
      file_name: file.name,
      mime_type: file.type || null,
      size_bytes: file.size,
      requires_signature: formData.get("requires_signature") === "on",
    },
    parseAudienceForm(formData),
    profile.id,
  );

  revalidatePath("/admin/documents");
  revalidatePath("/documents");
  redirect("/admin/documents?uploaded=1");
}

export async function archive(formData: FormData) {
  await requirePermission("documents.manage");
  const documentId = String(formData.get("document_id") ?? "");
  if (documentId) await archiveDocument(documentId);

  revalidatePath("/admin/documents");
  revalidatePath("/documents");
}
