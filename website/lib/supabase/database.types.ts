/**
 * Database generic for the Supabase client.
 *
 * Built from the domain types in lib/types.ts so there is exactly one place to
 * edit when a column changes. Once the project is linked you can replace this
 * file wholesale with the generated version:
 *
 *   npx supabase gen types typescript --linked > lib/supabase/database.types.ts
 *
 * Until then this hand-written mapping gives the same end-to-end type safety
 * for everything the app actually queries.
 */

import type {
  Announcement,
  AnnouncementAudience,
  Attendance,
  AutopaySettings,
  CalendarToken,
  Charge,
  DocumentAudience,
  DocumentSignature,
  EmergencyContact,
  EventAttachment,
  EventAudience,
  Group,
  Message,
  MessageAttachment,
  MessageRead,
  MessageThread,
  MediaAlbum,
  MediaItem,
  NotificationLog,
  Order,
  OrderItem,
  OrgDocument,
  OrgEvent,
  OrgSettings,
  Payment,
  Player,
  PlayerEvaluation,
  PlayerGuardian,
  Profile,
  Registration,
  RegistrationForm,
  RolePermission,
  Sponsor,
  StoreProduct,
  StoreVariant,
  Team,
  TeamCoach,
  TeamPlayer,
  ThreadParticipant,
} from "@/lib/types";

/**
 * Rows are fully typed; Insert/Update stay permissive because most columns
 * carry database defaults (ids, timestamps, generated age divisions).
 */
type TableFor<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: {
      org_settings: TableFor<OrgSettings>;
      profiles: TableFor<Profile>;
      role_permissions: TableFor<RolePermission>;
      players: TableFor<Player>;
      player_guardians: TableFor<PlayerGuardian>;
      emergency_contacts: TableFor<EmergencyContact>;
      teams: TableFor<Team>;
      team_coaches: TableFor<TeamCoach>;
      team_players: TableFor<TeamPlayer>;
      groups: TableFor<Group>;
      group_players: TableFor<{ group_id: string; player_id: string }>;
      group_profiles: TableFor<{ group_id: string; profile_id: string }>;
      events: TableFor<OrgEvent>;
      event_audiences: TableFor<EventAudience>;
      event_attachments: TableFor<EventAttachment>;
      attendance: TableFor<Attendance>;
      announcements: TableFor<Announcement>;
      announcement_audiences: TableFor<AnnouncementAudience>;
      player_evaluations: TableFor<PlayerEvaluation>;
      message_threads: TableFor<MessageThread>;
      thread_participants: TableFor<ThreadParticipant>;
      messages: TableFor<Message>;
      message_attachments: TableFor<MessageAttachment>;
      message_reads: TableFor<MessageRead>;
      documents: TableFor<OrgDocument>;
      document_audiences: TableFor<DocumentAudience>;
      document_signatures: TableFor<DocumentSignature>;
      charges: TableFor<Charge>;
      payments: TableFor<Payment>;
      autopay_settings: TableFor<AutopaySettings>;
      registration_forms: TableFor<RegistrationForm>;
      registrations: TableFor<Registration>;
      store_products: TableFor<StoreProduct>;
      store_variants: TableFor<StoreVariant>;
      orders: TableFor<Order>;
      order_items: TableFor<OrderItem>;
      sponsors: TableFor<Sponsor>;
      media_albums: TableFor<MediaAlbum>;
      media_items: TableFor<MediaItem>;
      calendar_tokens: TableFor<CalendarToken>;
      notification_log: TableFor<NotificationLog>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
