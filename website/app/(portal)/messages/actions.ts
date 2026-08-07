"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireProfile, getPermissionOverrides } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { parseAudienceForm } from "@/lib/audiences";
import {
  createThread,
  markThreadRead,
  replyToThread,
  setRepliesDisabled,
  setThreadArchived,
  setThreadPinned,
} from "@/lib/messages";

/**
 * §13 Messaging actions.
 *
 * Permission checks live here rather than in the UI: hiding the "message
 * everyone" option is a courtesy, refusing the submission is the control.
 */

export async function startThread(formData: FormData) {
  const profile = await requireProfile();
  const overrides = await getPermissionOverrides();

  if (!hasPermission(profile.role, "messages.initiate", overrides)) {
    redirect("/messages?error=forbidden");
  }

  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const scope = String(formData.get("audience_scope") ?? "custom");

  if (!subject || !body) {
    redirect(`/messages/new?error=${encodeURIComponent("Add a subject and a message.")}`);
  }

  // Only certain roles may address the whole organization.
  if (
    scope === "organization" &&
    !hasPermission(profile.role, "messages.message_org", overrides)
  ) {
    redirect(
      `/messages/new?error=${encodeURIComponent(
        "You do not have permission to message the entire organization.",
      )}`,
    );
  }

  const audiences = parseAudienceForm(formData);
  if (audiences.length === 0) {
    redirect(`/messages/new?error=${encodeURIComponent("Choose who should receive this.")}`);
  }

  const announcementOnly = formData.get("announcement_only") === "on";

  const thread = await createThread({
    subject,
    body,
    kind: announcementOnly ? "announcement" : "conversation",
    repliesDisabled: announcementOnly,
    audiences,
    senderId: profile.id,
    notifyEmail: true,
    notifySms: formData.get("notify_sms") === "on",
  });

  revalidatePath("/messages");
  redirect(`/messages/${thread.id}`);
}

export async function sendReply(formData: FormData) {
  const profile = await requireProfile();
  const threadId = String(formData.get("thread_id") ?? "");
  const body = String(formData.get("body") ?? "").trim();

  if (!threadId || !body) redirect(`/messages/${threadId}`);

  await replyToThread(threadId, body, profile.id);

  revalidatePath(`/messages/${threadId}`);
  revalidatePath("/messages");
  redirect(`/messages/${threadId}`);
}

export async function markRead(formData: FormData) {
  const profile = await requireProfile();
  const threadId = String(formData.get("thread_id") ?? "");
  if (threadId) await markThreadRead(threadId, profile.id);
  revalidatePath("/messages");
}

export async function toggleArchive(formData: FormData) {
  const profile = await requireProfile();
  const threadId = String(formData.get("thread_id") ?? "");
  const archived = formData.get("archived") === "true";

  await setThreadArchived(threadId, profile.id, archived);
  revalidatePath("/messages");
  redirect(archived ? "/messages" : "/messages?archived=1");
}

export async function togglePin(formData: FormData) {
  const profile = await requireProfile();
  const threadId = String(formData.get("thread_id") ?? "");
  const pinned = formData.get("pinned") === "true";

  await setThreadPinned(threadId, profile.id, pinned);
  revalidatePath("/messages");
  redirect("/messages");
}

/** §13 Admin can disable replies on an announcement-type thread. */
export async function toggleReplies(formData: FormData) {
  const profile = await requireProfile();
  const overrides = await getPermissionOverrides();

  if (!hasPermission(profile.role, "messages.message_org", overrides)) {
    redirect("/messages?error=forbidden");
  }

  const threadId = String(formData.get("thread_id") ?? "");
  const disabled = formData.get("disabled") === "true";

  await setRepliesDisabled(threadId, disabled);
  revalidatePath(`/messages/${threadId}`);
  redirect(`/messages/${threadId}`);
}
