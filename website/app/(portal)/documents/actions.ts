"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { requireProfile } from "@/lib/auth";
import { getDocument, getDocumentUrl, signDocument } from "@/lib/documents";

/**
 * §14 Electronic signature.
 *
 * The typed name is the signature. IP address and user agent are captured
 * alongside it so the record can answer "who agreed to this waiver, and when"
 * months later — which is the only reason to have e-signatures at all.
 */
export async function sign(formData: FormData) {
  const profile = await requireProfile();

  const documentId = String(formData.get("document_id") ?? "");
  const signedName = String(formData.get("signed_name") ?? "").trim();
  const playerId = String(formData.get("player_id") ?? "") || null;

  if (!documentId || !signedName) {
    redirect(`/documents?error=${encodeURIComponent("Type your full name to sign.")}`);
  }

  // A signature that does not match the account holder's name is a red flag
  // worth blocking at the door rather than discovering in a dispute.
  const expected = `${profile.first_name} ${profile.last_name}`.trim().toLowerCase();
  if (expected && signedName.toLowerCase() !== expected) {
    redirect(
      `/documents?error=${encodeURIComponent(
        `Please sign with your full name exactly as it appears on your account: ${profile.first_name} ${profile.last_name}.`,
      )}`,
    );
  }

  const headerList = await headers();

  await signDocument({
    documentId,
    profileId: profile.id,
    playerId,
    signedName,
    ipAddress:
      headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      headerList.get("x-real-ip"),
    userAgent: headerList.get("user-agent"),
  });

  revalidatePath("/documents");
  revalidatePath("/dashboard");
  redirect("/documents?signed=1");
}

/**
 * Documents live in a private bucket, so a download is a redirect to a
 * short-lived signed URL rather than a public path.
 */
export async function openDocument(formData: FormData) {
  await requireProfile();
  const documentId = String(formData.get("document_id") ?? "");
  const download = formData.get("download") === "true";

  const document = await getDocument(documentId);
  if (!document) redirect("/documents?error=Not%20found");

  const url = await getDocumentUrl(document, { download });
  if (!url) {
    redirect(`/documents?error=${encodeURIComponent("Could not open that file.")}`);
  }

  redirect(url);
}
