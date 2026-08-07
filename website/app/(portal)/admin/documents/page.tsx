import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { archive, uploadDocument } from "@/app/(portal)/admin/documents/actions";
import { AudiencePicker } from "@/components/portal/AudiencePicker";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField, FormSelect, FormTextarea } from "@/components/ui/FormField";
import { getPermissionOverrides, requirePermission } from "@/lib/auth";
import { hasPermission, isAdminRole } from "@/lib/permissions";
import { listDocuments } from "@/lib/documents";
import { listMyCoachedTeams, listTeams } from "@/lib/teams";
import { listGroups } from "@/lib/groups";
import { formatFileSize } from "@/lib/format";
import { DOCUMENT_CATEGORY_LABELS, type DocumentCategory } from "@/lib/types";

export const metadata: Metadata = { title: "Documents" };

const CATEGORIES = Object.keys(DOCUMENT_CATEGORY_LABELS) as DocumentCategory[];

/** §14 Document management — upload, target an audience, require a signature. */
export default async function AdminDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ uploaded?: string; error?: string }>;
}) {
  const params = await searchParams;
  const profile = await requirePermission("documents.manage");
  const overrides = await getPermissionOverrides();

  const admin = isAdminRole(profile.role);
  const [documents, teams, groups] = await Promise.all([
    listDocuments(),
    admin ? listTeams() : listMyCoachedTeams(),
    admin ? listGroups() : Promise.resolve([]),
  ]);

  return (
    <>
      <PageHeader
        title="Documents"
        description="Waivers, handbooks, policies, and forms. Files are stored privately and served through expiring links."
      />

      {params.uploaded && (
        <Alert tone="success" className="mb-6">
          Document uploaded and shared with the audience you chose.
        </Alert>
      )}
      {params.error && (
        <Alert tone="error" className="mb-6">
          {params.error}
        </Alert>
      )}

      <form action={uploadDocument} className="space-y-6" encType="multipart/form-data">
        <Card>
          <h2 className="mb-4 text-lg font-bold text-ink">Upload a document</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Title" name="title" required placeholder="2026 Season Waiver" />
            <FormSelect label="Category" name="category" defaultValue="waiver">
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {DOCUMENT_CATEGORY_LABELS[category]}
                </option>
              ))}
            </FormSelect>
          </div>

          <div className="mt-4">
            <FormTextarea label="Description" name="description" rows={2} />
          </div>

          <div className="mt-4">
            <label htmlFor="file" className="block text-sm font-semibold text-ink">
              File <span className="text-primary">*</span>
            </label>
            <input
              id="file"
              name="file"
              type="file"
              required
              accept="application/pdf,image/jpeg,image/png"
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-primary file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white"
            />
            <p className="mt-1 text-xs text-muted">PDF, JPG, or PNG. Up to 25 MB.</p>
          </div>

          <label className="mt-4 flex items-start gap-3">
            <input
              type="checkbox"
              name="requires_signature"
              className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
            />
            <span>
              <span className="block text-sm font-semibold text-ink">
                Require an electronic signature
              </span>
              <span className="block text-xs text-muted">
                Families must sign before a registration can be approved.
              </span>
            </span>
          </label>
        </Card>

        <AudiencePicker
          teams={teams}
          groups={groups}
          defaultScope="organization"
          canMessageOrg={hasPermission(profile.role, "messages.message_org", overrides)}
        />

        <div className="flex justify-end">
          <Button type="submit">Upload document</Button>
        </div>
      </form>

      <h2 className="mb-3 mt-10 text-lg font-bold text-ink">Library</h2>
      {documents.length === 0 ? (
        <EmptyState
          title="No documents yet"
          description="Upload your waiver and parent handbook to get started."
        />
      ) : (
        <ul className="space-y-3">
          {documents.map((document) => (
            <li key={document.id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-ink">{document.title}</p>
                      <Badge tone="neutral">
                        {DOCUMENT_CATEGORY_LABELS[document.category]}
                      </Badge>
                      {document.requires_signature && (
                        <Badge tone="warning">
                          {document.signature_count} signature
                          {document.signature_count === 1 ? "" : "s"}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {document.file_name}
                      {document.size_bytes ? ` · ${formatFileSize(document.size_bytes)}` : ""}
                    </p>
                  </div>

                  <form action={archive}>
                    <input type="hidden" name="document_id" value={document.id} />
                    <button
                      type="submit"
                      className="text-xs font-semibold text-muted hover:text-primary"
                    >
                      Archive
                    </button>
                  </form>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
