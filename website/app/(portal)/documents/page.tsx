import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { openDocument, sign } from "@/app/(portal)/documents/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { requireProfile } from "@/lib/auth";
import { listDocuments } from "@/lib/documents";
import { formatFileSize } from "@/lib/format";
import { DOCUMENT_CATEGORY_LABELS, type DocumentCategory } from "@/lib/types";

export const metadata: Metadata = { title: "Documents" };

/**
 * §14 Document Center — waivers, handbook, policies, medical forms, player
 * agreements, coach documents, and tournament information, grouped by
 * category, with in-browser viewing and electronic signing.
 */
export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ signed?: string; error?: string }>;
}) {
  const flags = await searchParams;
  const profile = await requireProfile();
  const documents = await listDocuments();

  const outstanding = documents.filter((doc) => doc.requires_signature && !doc.signed);

  const categories = Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[];
  const grouped = categories
    .map((category) => ({
      category,
      label: DOCUMENT_CATEGORY_LABELS[category],
      documents: documents.filter((doc) => doc.category === category),
    }))
    .filter((group) => group.documents.length > 0);

  return (
    <>
      <PageHeader
        title="Documents"
        description="Waivers, handbooks, and forms. Anything needing a signature is flagged."
      />

      {flags.signed && (
        <Alert tone="success" className="mb-6">
          Signature recorded. Thank you.
        </Alert>
      )}
      {flags.error && (
        <Alert tone="error" className="mb-6">
          {flags.error}
        </Alert>
      )}

      {outstanding.length > 0 && (
        <Alert tone="warning" className="mb-6">
          You have {outstanding.length} document{outstanding.length === 1 ? "" : "s"}{" "}
          waiting for your signature. Registration cannot be approved until
          {outstanding.length === 1 ? " it is" : " they are"} signed.
        </Alert>
      )}

      {documents.length === 0 ? (
        <EmptyState
          title="No documents yet"
          description="Waivers and handbooks appear here once the organization uploads them."
        />
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <div key={group.category}>
              <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">
                {group.label}
              </h2>

              <div className="space-y-3">
                {group.documents.map((document) => (
                  <Card key={document.id}>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-ink">{document.title}</p>
                          {document.requires_signature &&
                            (document.signed ? (
                              <Badge tone="success">Signed</Badge>
                            ) : (
                              <Badge tone="danger">Signature required</Badge>
                            ))}
                        </div>
                        {document.description && (
                          <p className="mt-1 text-sm text-muted">{document.description}</p>
                        )}
                        <p className="mt-1 text-xs text-muted">
                          {document.file_name}
                          {document.size_bytes
                            ? ` · ${formatFileSize(document.size_bytes)}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex shrink-0 gap-2">
                        {/* §14 PDF viewing (inline) and file download */}
                        <form action={openDocument}>
                          <input type="hidden" name="document_id" value={document.id} />
                          <Button type="submit" variant="ghost" size="sm">
                            View
                          </Button>
                        </form>
                        <form action={openDocument}>
                          <input type="hidden" name="document_id" value={document.id} />
                          <input type="hidden" name="download" value="true" />
                          <Button type="submit" variant="ghost" size="sm">
                            Download
                          </Button>
                        </form>
                      </div>
                    </div>

                    {/* §14 Electronic signatures */}
                    {document.requires_signature && !document.signed && (
                      <form
                        action={sign}
                        className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end"
                      >
                        <input type="hidden" name="document_id" value={document.id} />
                        <div className="flex-1">
                          <label
                            htmlFor={`sign-${document.id}`}
                            className="block text-sm font-semibold text-ink"
                          >
                            Type your full name to sign
                          </label>
                          <input
                            id={`sign-${document.id}`}
                            name="signed_name"
                            required
                            placeholder={`${profile.first_name} ${profile.last_name}`}
                            className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm outline-none focus:border-primary"
                          />
                          <p className="mt-1 text-xs text-muted">
                            Typing your name here is a legal signature. We record the
                            date, time, and device.
                          </p>
                        </div>
                        <Button type="submit">Sign</Button>
                      </form>
                    )}
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
