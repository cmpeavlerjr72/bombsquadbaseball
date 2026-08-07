import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAudienceRecipients } from "@/lib/audiences";
import { sendEmail } from "@/lib/notify/email";
import { sendSms } from "@/lib/notify/sms";
import { publicEnv } from "@/lib/env";
import type {
  AudienceSelection,
  Message,
  MessageAttachment,
  MessageKind,
  MessageThread,
  Profile,
} from "@/lib/types";

/**
 * MESSAGING — requirements §13 plus the "Internal Messaging / Email System"
 * appendix, which is the most detailed section in the whole document.
 *
 * The organizing idea: a built-in inbox on every account, so nobody's personal
 * email address is ever exposed. Threads are addressed to teams and groups
 * rather than to a frozen list of people, which is what makes recipients
 * "automatically update based on roster assignments" — a player who joins the
 * 12U team next week can read the 12U thread immediately, and a family who
 * leaves stops receiving it, with no list maintenance.
 *
 * Sends use the admin client because a coach messaging their team must reach
 * parents whose profiles they cannot otherwise read. Every entry point checks
 * permissions before calling in.
 */

export type ThreadListItem = MessageThread & {
  unread_count: number;
  pinned: boolean;
  archived: boolean;
  last_message_preview: string;
  last_sender_name: string;
  participant_count: number;
};

export type MessageWithSender = Message & {
  sender_name: string;
  sender_role: string | null;
  attachments: MessageAttachment[];
  read_by_count: number;
};

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

/**
 * The signed-in user's inbox. RLS returns threads they participate in plus
 * threads addressed to their teams/groups, so this needs no scoping of its own.
 */
export async function listThreads(
  options: { archived?: boolean; search?: string } = {},
): Promise<ThreadListItem[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  let query = supabase
    .from("message_threads")
    .select(
      `*,
       thread_participants ( profile_id, archived, pinned, last_read_at ),
       messages ( id, body, created_at, sender_id )`,
    )
    .order("last_message_at", { ascending: false })
    .limit(200);

  // §13 "Searchable inbox and sent messages" — subject search in SQL, body
  // search applied below so one query covers both.
  if (options.search) {
    query = query.ilike("subject", `%${options.search}%`);
  }

  const { data, error } = await query;
  if (error) throw new Error(`Failed to load inbox: ${error.message}`);

  type Row = MessageThread & {
    thread_participants: {
      profile_id: string;
      archived: boolean;
      pinned: boolean;
      last_read_at: string | null;
    }[];
    messages: { id: string; body: string; created_at: string; sender_id: string | null }[];
  };

  const senderIds = new Set<string>();
  for (const row of (data as unknown as Row[] | null) ?? []) {
    for (const message of row.messages) {
      if (message.sender_id) senderIds.add(message.sender_id);
    }
  }
  const names = await lookupNames([...senderIds]);

  const threads: ThreadListItem[] = ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { thread_participants, messages, ...thread } = row;
    const mine = thread_participants.find((p) => p.profile_id === user.id);

    const sorted = [...messages].sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
    );
    const last = sorted.at(-1);

    // Unread = messages after my last_read_at that I did not send.
    const since = mine?.last_read_at ? new Date(mine.last_read_at).getTime() : 0;
    const unread = sorted.filter(
      (m) => m.sender_id !== user.id && new Date(m.created_at).getTime() > since,
    ).length;

    return {
      ...thread,
      unread_count: unread,
      pinned: mine?.pinned ?? false,
      archived: mine?.archived ?? false,
      last_message_preview: last ? last.body.slice(0, 140) : "",
      last_sender_name: last?.sender_id ? names.get(last.sender_id) ?? "" : "System",
      participant_count: thread_participants.length,
    };
  });

  const wantArchived = options.archived ?? false;
  let visible = threads.filter((t) => t.archived === wantArchived);

  if (options.search) {
    const term = options.search.toLowerCase();
    visible = visible.filter(
      (t) =>
        t.subject.toLowerCase().includes(term) ||
        t.last_message_preview.toLowerCase().includes(term),
    );
  }

  // §13 "Important/pinned messages" float to the top.
  return visible.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime();
  });
}

export async function getThread(threadId: string): Promise<{
  thread: MessageThread;
  messages: MessageWithSender[];
} | null> {
  const supabase = await createClient();

  const { data: thread } = await supabase
    .from("message_threads")
    .select("*")
    .eq("id", threadId)
    .maybeSingle();

  if (!thread) return null;

  const { data, error } = await supabase
    .from("messages")
    .select("*, message_attachments ( * ), message_reads ( profile_id )")
    .eq("thread_id", threadId)
    .order("created_at");

  if (error) throw new Error(`Failed to load messages: ${error.message}`);

  type Row = Message & {
    message_attachments: MessageAttachment[];
    message_reads: { profile_id: string }[];
  };

  const rows = (data as unknown as Row[] | null) ?? [];
  const senderIds = [...new Set(rows.map((r) => r.sender_id).filter(Boolean))] as string[];
  const [names, roles] = await Promise.all([
    lookupNames(senderIds),
    lookupRoles(senderIds),
  ]);

  const messages: MessageWithSender[] = rows.map((row) => {
    const { message_attachments, message_reads, ...message } = row;
    return {
      ...message,
      sender_name: message.sender_id ? names.get(message.sender_id) ?? "Unknown" : "Bomb Squad",
      sender_role: message.sender_id ? roles.get(message.sender_id) ?? null : null,
      attachments: message_attachments,
      read_by_count: message_reads.length,
    };
  });

  return { thread, messages };
}

/** Total unread across the inbox — the header badge. */
export async function unreadCount(): Promise<number> {
  const threads = await listThreads();
  return threads.reduce((total, thread) => total + thread.unread_count, 0);
}

async function lookupNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, first_name, last_name")
    .in("id", ids);

  return new Map(
    (data ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`.trim() || "Member"]),
  );
}

async function lookupRoles(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const supabase = createAdminClient();
  const { data } = await supabase.from("profiles").select("id, role").in("id", ids);
  return new Map((data ?? []).map((p) => [p.id, p.role]));
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

/**
 * Start a thread and deliver the first message.
 *
 * `audiences` decides who receives it. Team and group selections are also
 * stored on the thread itself so membership stays dynamic; individual
 * recipients become explicit participant rows.
 */
export async function createThread(input: {
  subject: string;
  body: string;
  kind?: MessageKind;
  repliesDisabled?: boolean;
  audiences: AudienceSelection[];
  senderId: string;
  notifyEmail?: boolean;
  notifySms?: boolean;
  systemKind?: string;
}): Promise<MessageThread> {
  const supabase = createAdminClient();

  const teamSelection = input.audiences.find((a) => a.kind === "team");
  const groupSelection = input.audiences.find((a) => a.kind === "group");
  const singleTeam =
    input.audiences.filter((a) => a.kind === "team").length === 1 ? teamSelection : undefined;
  const singleGroup =
    input.audiences.filter((a) => a.kind === "group").length === 1 ? groupSelection : undefined;

  const { data: thread, error } = await supabase
    .from("message_threads")
    .insert({
      subject: input.subject,
      kind: input.kind ?? "conversation",
      replies_disabled: input.repliesDisabled ?? false,
      team_id: singleTeam?.team_id ?? null,
      group_id: singleGroup?.group_id ?? null,
      created_by: input.senderId,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to start conversation: ${error.message}`);

  const recipients = await resolveAudienceRecipients(input.audiences);
  const participantIds = new Set(recipients.map((r) => r.profile_id));
  participantIds.add(input.senderId);

  await supabase.from("thread_participants").upsert(
    [...participantIds].map((profile_id) => ({
      thread_id: thread.id,
      profile_id,
      // The sender has by definition read their own message.
      last_read_at: profile_id === input.senderId ? new Date().toISOString() : null,
    })),
  );

  const { error: messageError } = await supabase.from("messages").insert({
    thread_id: thread.id,
    sender_id: input.senderId,
    body: input.body,
    system_kind: input.systemKind ?? null,
  });

  if (messageError) {
    throw new Error(`Conversation created but message failed: ${messageError.message}`);
  }

  await notifyRecipients(thread, input.body, recipients, {
    email: input.notifyEmail ?? true,
    sms: input.notifySms ?? false,
    excludeProfileId: input.senderId,
  });

  return thread;
}

/** Reply to an existing thread. RLS blocks this when replies are disabled. */
export async function replyToThread(
  threadId: string,
  body: string,
  senderId: string,
): Promise<Message> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("messages")
    .insert({ thread_id: threadId, sender_id: senderId, body })
    .select()
    .single();

  if (error) throw new Error(`Failed to send reply: ${error.message}`);

  // Notify the other participants on their external email.
  const admin = createAdminClient();
  const [{ data: thread }, { data: participants }] = await Promise.all([
    admin.from("message_threads").select("*").eq("id", threadId).maybeSingle(),
    admin.from("thread_participants").select("profile_id").eq("thread_id", threadId),
  ]);

  if (thread && participants) {
    const ids = participants.map((p) => p.profile_id).filter((id) => id !== senderId);
    if (ids.length > 0) {
      const { data: profiles } = await admin
        .from("profiles")
        .select("id, email, phone, first_name, last_name, email_notifications, sms_opt_in")
        .in("id", ids)
        .eq("archived", false);

      await notifyRecipients(
        thread,
        body,
        (profiles ?? []).map((p) => ({
          profile_id: p.id,
          email: p.email,
          phone: p.phone,
          first_name: p.first_name,
          last_name: p.last_name,
          email_notifications: p.email_notifications,
          sms_opt_in: p.sms_opt_in,
        })),
        { email: true, sms: false, excludeProfileId: senderId },
      );
    }
  }

  return data;
}

/**
 * §13 "Email notification to the user's regular email when a new internal
 * message is received" — the notice says a message arrived and links to the
 * inbox; it deliberately does not quote the whole body into an external inbox.
 */
async function notifyRecipients(
  thread: MessageThread,
  body: string,
  recipients: { profile_id: string; email: string; phone: string | null; email_notifications: boolean; sms_opt_in: boolean }[],
  options: { email: boolean; sms: boolean; excludeProfileId?: string },
): Promise<void> {
  const targets = recipients.filter((r) => r.profile_id !== options.excludeProfileId);
  const link = `${publicEnv.siteUrl}/messages/${thread.id}`;
  const preview = body.length > 200 ? `${body.slice(0, 197)}...` : body;

  if (options.email) {
    for (const recipient of targets.filter((r) => r.email_notifications && r.email)) {
      await sendEmail({
        to: recipient.email,
        subject: `New message: ${thread.subject}`,
        text: `You have a new message in your Bomb Squad inbox.\n\n${preview}\n\nRead and reply: ${link}`,
        profileId: recipient.profile_id,
      });
    }
  }

  if (options.sms) {
    for (const recipient of targets.filter((r) => r.sms_opt_in && r.phone)) {
      await sendSms({
        to: recipient.phone as string,
        body: `Bomb Squad: new message "${thread.subject}". ${link}`,
        profileId: recipient.profile_id,
      });
    }
  }
}

/** Mark a thread read up to now, and record per-message read receipts. */
export async function markThreadRead(threadId: string, profileId: string): Promise<void> {
  const supabase = await createClient();

  await supabase
    .from("thread_participants")
    .upsert({
      thread_id: threadId,
      profile_id: profileId,
      last_read_at: new Date().toISOString(),
    });

  // §13 "Admin can see delivery/read status".
  const { data: messages } = await supabase
    .from("messages")
    .select("id")
    .eq("thread_id", threadId);

  if (messages?.length) {
    await supabase.from("message_reads").upsert(
      messages.map((m) => ({ message_id: m.id, profile_id: profileId })),
      { onConflict: "message_id,profile_id", ignoreDuplicates: true },
    );
  }
}

export async function setThreadArchived(
  threadId: string,
  profileId: string,
  archived: boolean,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("thread_participants")
    .upsert({ thread_id: threadId, profile_id: profileId, archived });
  if (error) throw new Error(`Failed to archive: ${error.message}`);
}

export async function setThreadPinned(
  threadId: string,
  profileId: string,
  pinned: boolean,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("thread_participants")
    .upsert({ thread_id: threadId, profile_id: profileId, pinned });
  if (error) throw new Error(`Failed to pin: ${error.message}`);
}

/** §13 Admin can disable replies on an announcement-type thread. */
export async function setRepliesDisabled(
  threadId: string,
  disabled: boolean,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("message_threads")
    .update({ replies_disabled: disabled })
    .eq("id", threadId);
  if (error) throw new Error(`Failed to update thread: ${error.message}`);
}

/**
 * §13 "Automatic messages for registrations, payments, roster assignments,
 * schedule changes, etc." Called from those flows so families get a durable
 * record in their inbox rather than only a transient toast.
 */
export async function sendSystemMessage(input: {
  to: string[];
  subject: string;
  body: string;
  systemKind: string;
}): Promise<void> {
  if (input.to.length === 0) return;
  const supabase = createAdminClient();

  const { data: thread, error } = await supabase
    .from("message_threads")
    .insert({
      subject: input.subject,
      kind: "announcement",
      replies_disabled: true,
      created_by: null,
    })
    .select()
    .single();

  if (error || !thread) return;

  await supabase
    .from("thread_participants")
    .upsert(input.to.map((profile_id) => ({ thread_id: thread.id, profile_id })));

  await supabase.from("messages").insert({
    thread_id: thread.id,
    sender_id: null,
    body: input.body,
    system_kind: input.systemKind,
  });

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, email, email_notifications")
    .in("id", input.to)
    .eq("archived", false);

  for (const profile of profiles ?? []) {
    if (!profile.email_notifications) continue;
    await sendEmail({
      to: profile.email,
      subject: input.subject,
      text: `${input.body}\n\nView in your inbox: ${publicEnv.siteUrl}/messages/${thread.id}`,
      profileId: profile.id,
    });
  }
}

/** People the signed-in user is allowed to start a conversation with. */
export async function listMessageableProfiles(): Promise<
  Pick<Profile, "id" | "first_name" | "last_name" | "role">[]
> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, role")
    .eq("archived", false)
    .order("last_name");
  return data ?? [];
}
