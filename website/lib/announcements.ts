import "server-only";

import { createClient } from "@/lib/supabase/server";
import {
  emailable,
  resolveAudienceRecipients,
  smsable,
  type Recipient,
} from "@/lib/audiences";
import { sendBulkEmail } from "@/lib/notify/email";
import { sendBulkSms } from "@/lib/notify/sms";
import type { Announcement, AnnouncementAudience, AudienceSelection } from "@/lib/types";

/**
 * ANNOUNCEMENTS — requirements §12.
 *
 * One-way notices to the organization, teams, groups, or individual families.
 * Delivery is always to the dashboard (the row itself, filtered by RLS), with
 * email and SMS as opt-in extras per announcement. Push notifications are
 * explicitly out of scope in Exhibit A.
 */

export type AnnouncementWithAudience = Announcement & {
  audiences: AnnouncementAudience[];
  author_name: string | null;
};

export async function listAnnouncements(limit = 50): Promise<AnnouncementWithAudience[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("announcements")
    .select("*, announcement_audiences ( * ), profiles!announcements_created_by_fkey ( first_name, last_name )")
    .order("pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to load announcements: ${error.message}`);

  type Row = Announcement & {
    announcement_audiences: AnnouncementAudience[];
    profiles: { first_name: string; last_name: string } | null;
  };

  return ((data as unknown as Row[] | null) ?? []).map((row) => {
    const { announcement_audiences, profiles, ...announcement } = row;
    return {
      ...announcement,
      audiences: announcement_audiences,
      author_name: profiles ? `${profiles.first_name} ${profiles.last_name}`.trim() : null,
    };
  });
}

export async function getAnnouncement(id: string): Promise<AnnouncementWithAudience | null> {
  const all = await listAnnouncements(200);
  return all.find((a) => a.id === id) ?? null;
}

export async function createAnnouncement(
  input: {
    title: string;
    body: string;
    pinned?: boolean;
    notify_email?: boolean;
    notify_sms?: boolean;
  },
  audiences: AudienceSelection[],
  createdBy: string,
): Promise<{ announcement: Announcement; notified: number }> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("announcements")
    .insert({
      title: input.title,
      body: input.body,
      pinned: input.pinned ?? false,
      notify_email: input.notify_email ?? false,
      notify_sms: input.notify_sms ?? false,
      created_by: createdBy,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to post announcement: ${error.message}`);

  if (audiences.length > 0) {
    const { error: audienceError } = await supabase.from("announcement_audiences").insert(
      audiences.map((a) => ({
        announcement_id: data.id,
        kind: a.kind,
        team_id: a.team_id ?? null,
        group_id: a.group_id ?? null,
        player_id: a.player_id ?? null,
        profile_id: a.profile_id ?? null,
      })),
    );
    if (audienceError) {
      throw new Error(`Announcement saved but audience failed: ${audienceError.message}`);
    }
  }

  let notified = 0;
  if (input.notify_email || input.notify_sms) {
    const recipients = await resolveAudienceRecipients(audiences);
    notified = await deliver(data, recipients, {
      email: input.notify_email ?? false,
      sms: input.notify_sms ?? false,
    });
  }

  return { announcement: data, notified };
}

async function deliver(
  announcement: Announcement,
  recipients: Recipient[],
  channels: { email: boolean; sms: boolean },
): Promise<number> {
  let count = 0;

  if (channels.email) {
    const result = await sendBulkEmail(
      emailable(recipients),
      announcement.title,
      announcement.body,
    );
    count += result.sent;
  }

  if (channels.sms) {
    // Keep SMS short — long bodies get split into several billable segments.
    const preview =
      announcement.body.length > 240
        ? `${announcement.body.slice(0, 237)}...`
        : announcement.body;
    const result = await sendBulkSms(
      smsable(recipients),
      `${announcement.title}\n\n${preview}`,
    );
    count += result.sent;
  }

  return count;
}

export async function updateAnnouncement(
  id: string,
  input: Partial<Pick<Announcement, "title" | "body" | "pinned">>,
): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("announcements").update(input).eq("id", id);
  if (error) throw new Error(`Failed to update announcement: ${error.message}`);
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) throw new Error(`Failed to delete announcement: ${error.message}`);
}
