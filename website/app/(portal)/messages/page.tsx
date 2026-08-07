import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import { togglePin } from "@/app/(portal)/messages/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { getPermissionOverrides, requireProfile } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { listThreads } from "@/lib/messages";
import { formatRelative } from "@/lib/format";

export const metadata: Metadata = { title: "Inbox" };

/**
 * §13 Internal inbox — searchable, archivable, with pinned threads on top and
 * unread counts. Personal email addresses are never shown: every thread is
 * addressed through the app.
 */
export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; archived?: string; error?: string }>;
}) {
  const params = await searchParams;
  const profile = await requireProfile();
  const overrides = await getPermissionOverrides();

  const showArchived = params.archived === "1";
  const threads = await listThreads({
    archived: showArchived,
    search: params.q,
  });

  const canCompose = hasPermission(profile.role, "messages.initiate", overrides);

  return (
    <>
      <PageHeader
        title={showArchived ? "Archived messages" : "Inbox"}
        description="Messages from coaches and the organization. Replies stay inside Bomb Squad — nobody sees your personal email."
        actions={
          canCompose ? (
            <Button href="/messages/new" size="sm">
              New message
            </Button>
          ) : null
        }
      />

      {params.error === "forbidden" && (
        <Alert tone="error" className="mb-6">
          You do not have permission to do that.
        </Alert>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* §13 Searchable inbox — GET form so results are linkable */}
        <form method="get" className="flex w-full max-w-sm gap-2">
          {showArchived && <input type="hidden" name="archived" value="1" />}
          <input
            type="search"
            name="q"
            defaultValue={params.q ?? ""}
            placeholder="Search messages…"
            aria-label="Search messages"
            className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary"
          />
          <Button type="submit" variant="ghost" size="sm">
            Search
          </Button>
        </form>

        <Link
          href={showArchived ? "/messages" : "/messages?archived=1"}
          className="text-sm font-semibold text-primary hover:underline"
        >
          {showArchived ? "Back to inbox" : "View archived"}
        </Link>
      </div>

      {threads.length === 0 ? (
        <EmptyState
          title={
            params.q
              ? "No messages match that search"
              : showArchived
                ? "Nothing archived"
                : "Your inbox is empty"
          }
          description={
            params.q
              ? "Try a different word from the subject or body."
              : "Messages from your coaches and the organization will appear here."
          }
        />
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-border">
            {threads.map((thread) => (
              <li
                key={thread.id}
                className={thread.unread_count > 0 ? "bg-primary/[0.03]" : ""}
              >
                <div className="flex items-start gap-3 px-4 py-3">
                  <Link href={`/messages/${thread.id}`} className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`truncate ${
                          thread.unread_count > 0
                            ? "font-bold text-ink"
                            : "font-semibold text-ink"
                        }`}
                      >
                        {thread.subject}
                      </span>
                      {thread.pinned && <Badge tone="warning">Pinned</Badge>}
                      {thread.kind === "announcement" && (
                        <Badge tone="info">Announcement</Badge>
                      )}
                      {thread.unread_count > 0 && (
                        <Badge tone="primary">{thread.unread_count} new</Badge>
                      )}
                    </div>

                    <p className="mt-0.5 line-clamp-1 text-sm text-muted">
                      <span className="font-medium text-ink">
                        {thread.last_sender_name}:
                      </span>{" "}
                      {thread.last_message_preview}
                    </p>

                    <p className="mt-0.5 text-xs text-muted">
                      {formatRelative(thread.last_message_at)}
                      {thread.participant_count > 2 &&
                        ` · ${thread.participant_count} people`}
                    </p>
                  </Link>

                  {/* §13 Important/pinned messages */}
                  <form action={togglePin} className="shrink-0">
                    <input type="hidden" name="thread_id" value={thread.id} />
                    <input
                      type="hidden"
                      name="pinned"
                      value={thread.pinned ? "false" : "true"}
                    />
                    <button
                      type="submit"
                      aria-label={thread.pinned ? "Unpin" : "Pin"}
                      title={thread.pinned ? "Unpin" : "Pin to top"}
                      className={`rounded p-2 text-lg leading-none ${
                        thread.pinned ? "text-primary" : "text-border hover:text-muted"
                      }`}
                    >
                      ★
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
