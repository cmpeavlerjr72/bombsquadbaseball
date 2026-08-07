import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/PortalShell";
import {
  markRead,
  sendReply,
  toggleArchive,
  toggleReplies,
} from "@/app/(portal)/messages/actions";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getPermissionOverrides, requireProfile } from "@/lib/auth";
import { isAdminRole, hasPermission } from "@/lib/permissions";
import { getThread, markThreadRead } from "@/lib/messages";
import { formatDateTime, initials } from "@/lib/format";
import { ROLE_LABELS, type UserRole } from "@/lib/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const thread = await getThread(id);
  return { title: thread?.thread.subject ?? "Message" };
}

/** §13 Thread view — read status, replies, archive, and admin reply control. */
export default async function ThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await requireProfile();
  const overrides = await getPermissionOverrides();

  const result = await getThread(id);
  if (!result) notFound();

  const { thread, messages } = result;

  // Opening the thread is what marks it read (§13 read/unread status).
  await markThreadRead(id, profile.id);

  const admin = isAdminRole(profile.role);
  const canModerate = hasPermission(profile.role, "messages.message_org", overrides);
  const canReply = !thread.replies_disabled || admin;

  return (
    <>
      <PageHeader
        title={thread.subject}
        description={
          thread.kind === "announcement"
            ? "Announcement from the organization"
            : "Conversation"
        }
        actions={
          <>
            <Button href="/messages" variant="ghost" size="sm">
              Back to inbox
            </Button>
            <form action={toggleArchive}>
              <input type="hidden" name="thread_id" value={thread.id} />
              <input type="hidden" name="archived" value="true" />
              <Button type="submit" variant="ghost" size="sm">
                Archive
              </Button>
            </form>
          </>
        }
      />

      {thread.replies_disabled && (
        <Alert tone="info" className="mb-6">
          Replies are turned off for this message.
          {canModerate && (
            <form action={toggleReplies} className="mt-2">
              <input type="hidden" name="thread_id" value={thread.id} />
              <input type="hidden" name="disabled" value="false" />
              <button
                type="submit"
                className="text-sm font-semibold text-primary hover:underline"
              >
                Allow replies
              </button>
            </form>
          )}
        </Alert>
      )}

      <Card className="p-0">
        <ul className="divide-y divide-border">
          {messages.map((message) => {
            const mine = message.sender_id === profile.id;
            return (
              <li key={message.id} className="flex gap-3 px-4 py-4">
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    message.sender_id
                      ? "bg-primary/10 text-primary"
                      : "bg-ink text-white"
                  }`}
                >
                  {message.sender_id
                    ? initials(
                        message.sender_name.split(" ")[0] ?? "",
                        message.sender_name.split(" ")[1] ?? "",
                      )
                    : "BS"}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-semibold text-ink">
                      {mine ? "You" : message.sender_name}
                    </span>
                    {message.sender_role && !mine && (
                      <span className="text-xs text-muted">
                        {ROLE_LABELS[message.sender_role as UserRole]}
                      </span>
                    )}
                    <span className="text-xs text-muted">
                      {formatDateTime(message.created_at)}
                    </span>
                    {message.system_kind && <Badge tone="neutral">Automatic</Badge>}
                  </div>

                  <p className="mt-1 whitespace-pre-line text-sm text-ink">
                    {message.body}
                  </p>

                  {message.attachments.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {message.attachments.map((attachment) => (
                        <li key={attachment.id} className="text-sm text-muted">
                          📎 {attachment.file_name}
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* §13 Admin can see delivery/read status */}
                  {admin && message.read_by_count > 0 && (
                    <p className="mt-1 text-xs text-muted">
                      Read by {message.read_by_count}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {canReply ? (
        <Card className="mt-4">
          <form action={sendReply} className="space-y-3">
            <input type="hidden" name="thread_id" value={thread.id} />
            <label htmlFor="reply-body" className="block text-sm font-semibold text-ink">
              Reply
            </label>
            <textarea
              id="reply-body"
              name="body"
              rows={4}
              required
              placeholder="Write your reply…"
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <div className="flex justify-end">
              <Button type="submit">Send reply</Button>
            </div>
          </form>
        </Card>
      ) : (
        <p className="mt-4 text-center text-sm text-muted">
          This is an announcement — you cannot reply to it. Need help?{" "}
          <Link href="/messages/new" className="font-semibold text-primary hover:underline">
            Start a new message
          </Link>
          .
        </p>
      )}

      {/* Keeps the inbox badge honest if JS is off and the read above raced. */}
      <form action={markRead} className="hidden">
        <input type="hidden" name="thread_id" value={thread.id} />
      </form>
    </>
  );
}
