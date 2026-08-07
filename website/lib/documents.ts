import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type {
  AudienceSelection,
  DocumentCategory,
  DocumentSignature,
  OrgDocument,
} from "@/lib/types";

/**
 * DOCUMENTS — requirements §14 (Document Center).
 *
 * Files live in the private `documents` Storage bucket; rows here carry the
 * metadata, audience, and signature requirement. Because the bucket is
 * private, every download goes through a short-lived signed URL rather than a
 * guessable public path — waivers and medical forms should not be one URL
 * share away from the open internet.
 */

const SIGNED_URL_TTL_SECONDS = 60 * 10;

export type DocumentWithStatus = OrgDocument & {
  signed: boolean;
  signature_count: number;
};

export async function listDocuments(
  options: { category?: DocumentCategory; teamId?: string } = {},
): Promise<DocumentWithStatus[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let query = supabase
    .from("documents")
    .select("*, document_signatures ( profile_id )")
    .eq("archived", false)
    .order("category")
    .order("title");

  if (options.category) query = query.eq("category", options.category);
  if (options.teamId) query = query.eq("team_id", options.teamId);

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load documents: ${error.message}`);

  type Row = OrgDocument & { document_signatures: { profile_id: string }[] };

  return ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { document_signatures, ...document } = row;
    return {
      ...document,
      signed: user ? document_signatures.some((s) => s.profile_id === user.id) : false,
      signature_count: document_signatures.length,
    };
  });
}

export async function getDocument(id: string): Promise<OrgDocument | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("documents").select("*").eq("id", id).maybeSingle();
  return data ?? null;
}

/**
 * A time-limited URL for viewing or downloading. `inline` keeps PDFs in the
 * browser viewer (§14 "PDF viewing"); otherwise the browser downloads it.
 */
export async function getDocumentUrl(
  document: OrgDocument,
  options: { download?: boolean } = {},
): Promise<string | null> {
  const supabase = await createClient();

  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(document.file_path, SIGNED_URL_TTL_SECONDS, {
      download: options.download ? document.file_name : undefined,
    });

  if (error) return null;
  return data.signedUrl;
}

/** Documents this user still owes a signature on — the parent dashboard tile. */
export async function listOutstandingSignatures(): Promise<OrgDocument[]> {
  const documents = await listDocuments();
  return documents.filter((d) => d.requires_signature && !d.signed);
}

export async function getSignatures(documentId: string): Promise<
  (DocumentSignature & { signer_name: string })[]
> {
  const supabase = await createClient();

  const { data } = await supabase
    .from("document_signatures")
    .select("*")
    .eq("document_id", documentId)
    .order("signed_at", { ascending: false });

  const rows = data ?? [];
  if (rows.length === 0) return [];

  const admin = createAdminClient();
  const { data: profiles } = await admin
    .from("profiles")
    .select("id, first_name, last_name")
    .in("id", [...new Set(rows.map((r) => r.profile_id))]);

  const names = new Map(
    (profiles ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`.trim()]),
  );

  return rows.map((row) => ({ ...row, signer_name: names.get(row.profile_id) ?? "Unknown" }));
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

export async function createDocument(
  input: {
    title: string;
    description?: string | null;
    category: DocumentCategory;
    file_path: string;
    file_name: string;
    mime_type?: string | null;
    size_bytes?: number | null;
    requires_signature?: boolean;
    team_id?: string | null;
  },
  audiences: AudienceSelection[],
  uploadedBy: string,
): Promise<OrgDocument> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("documents")
    .insert({ ...input, uploaded_by: uploadedBy })
    .select()
    .single();

  if (error) throw new Error(`Failed to save document: ${error.message}`);

  if (audiences.length > 0) {
    await supabase.from("document_audiences").insert(
      audiences.map((a) => ({
        document_id: data.id,
        kind: a.kind,
        team_id: a.team_id ?? null,
        group_id: a.group_id ?? null,
        player_id: a.player_id ?? null,
        profile_id: a.profile_id ?? null,
      })),
    );
  }

  return data;
}

export async function archiveDocument(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("documents").update({ archived: true }).eq("id", id);
  if (error) throw new Error(`Failed to archive document: ${error.message}`);
}

/**
 * §14 Electronic signature. The typed name is the signature; IP and user agent
 * are captured alongside it so the record can stand up to a later question of
 * "who agreed to this, and when".
 */
export async function signDocument(input: {
  documentId: string;
  profileId: string;
  playerId?: string | null;
  signedName: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}): Promise<void> {
  const supabase = await createClient();

  const { error } = await supabase.from("document_signatures").insert({
    document_id: input.documentId,
    profile_id: input.profileId,
    player_id: input.playerId ?? null,
    signed_name: input.signedName,
    ip_address: input.ipAddress ?? null,
    user_agent: input.userAgent ?? null,
  });

  if (error && !error.message.includes("duplicate")) {
    throw new Error(`Failed to record signature: ${error.message}`);
  }
}

/** Have all documents a registration form requires been signed for a player? */
export async function hasSignedAll(
  documentIds: string[],
  profileId: string,
  playerId: string,
): Promise<boolean> {
  if (documentIds.length === 0) return true;
  const supabase = await createClient();

  const { data } = await supabase
    .from("document_signatures")
    .select("document_id")
    .eq("profile_id", profileId)
    .in("document_id", documentIds);

  const signed = new Set((data ?? []).map((s) => s.document_id));
  void playerId;
  return documentIds.every((id) => signed.has(id));
}
