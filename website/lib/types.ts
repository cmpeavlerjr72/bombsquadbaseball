/**
 * DOMAIN TYPES — the shape of every record in the system.
 *
 * These mirror supabase/migrations/0001_schema.sql one-to-one. They are the
 * contract between the database and the rest of the app: pages and components
 * import from here, never from the Supabase client directly.
 *
 * If you change a column in a migration, change it here in the same commit.
 */

// ---------------------------------------------------------------------------
// Enums (mirror the Postgres enum types)
// ---------------------------------------------------------------------------

export type UserRole =
  | "super_admin"
  | "admin"
  | "coach"
  | "assistant_coach"
  | "parent"
  | "volunteer";

export type PlayerStatus =
  | "prospect"
  | "registered"
  | "active"
  | "waitlist"
  | "inactive"
  | "archived";

export type RosterType = "full" | "tournament_only";

export type EventType =
  | "practice"
  | "game"
  | "tournament"
  | "meeting"
  | "clinic"
  | "fundraiser"
  | "camp"
  | "organization";

export type AttendanceStatus =
  | "attending"
  | "not_attending"
  | "late"
  | "unsure";

export type AudienceType =
  | "organization"
  | "team"
  | "group"
  | "player"
  | "profile"
  | "coaches";

export type ChargeType =
  | "registration"
  | "dues"
  | "tournament"
  | "uniform"
  | "merchandise"
  | "donation";

export type ChargeStatus = "unpaid" | "paid" | "refunded" | "void";

export type RegistrationStatus =
  | "submitted"
  | "approved"
  | "waitlisted"
  | "rejected"
  | "withdrawn";

export type DocumentCategory =
  | "waiver"
  | "handbook"
  | "policy"
  | "medical"
  | "player_agreement"
  | "coach"
  | "tournament"
  | "other";

export type OrderStatus = "pending" | "paid" | "fulfilled" | "cancelled";

export type MessageKind = "conversation" | "announcement";

export type MediaType = "photo" | "video";

// ---------------------------------------------------------------------------
// Human-readable labels. Keeping these next to the types means a rename shows
// up everywhere at once — dropdowns, badges, exports, and email copy.
// ---------------------------------------------------------------------------

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: "Super Administrator",
  admin: "Administrator",
  coach: "Coach",
  assistant_coach: "Assistant Coach",
  parent: "Parent/Guardian",
  volunteer: "Volunteer",
};

export const PLAYER_STATUS_LABELS: Record<PlayerStatus, string> = {
  prospect: "Prospect",
  registered: "Registered",
  active: "Active",
  waitlist: "Waitlist",
  inactive: "Inactive",
  archived: "Archived",
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  practice: "Practice",
  game: "Game",
  tournament: "Tournament",
  meeting: "Meeting",
  clinic: "Clinic",
  fundraiser: "Fundraiser",
  camp: "Camp",
  organization: "Organization Event",
};

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  attending: "Attending",
  not_attending: "Not Attending",
  late: "Late",
  unsure: "Unsure",
};

export const CHARGE_TYPE_LABELS: Record<ChargeType, string> = {
  registration: "Registration Fee",
  dues: "Monthly Dues",
  tournament: "Tournament Fee",
  uniform: "Uniform",
  merchandise: "Merchandise",
  donation: "Donation",
};

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  waiver: "Waivers",
  handbook: "Parent Handbook",
  policy: "Organization Policies",
  medical: "Medical Forms",
  player_agreement: "Player Agreements",
  coach: "Coach Documents",
  tournament: "Tournament Information",
  other: "Other",
};

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  submitted: "Submitted",
  approved: "Approved",
  waitlisted: "Waitlisted",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

export type OrgSettings = {
  id: boolean;
  name: string;
  tagline: string;
  contact_email: string | null;
  contact_phone: string | null;
  address_line1: string | null;
  address_city: string | null;
  address_state: string | null;
  address_zip: string | null;
  age_cutoff_month: number;
  age_cutoff_day: number;
  updated_at: string;
};

export type Profile = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  role: UserRole;
  avatar_url: string | null;
  email_notifications: boolean;
  sms_opt_in: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
};

export type RolePermission = {
  role: UserRole;
  permission: string;
  allowed: boolean;
  updated_at: string;
};

export type Player = {
  id: string;
  first_name: string;
  last_name: string;
  preferred_name: string | null;
  date_of_birth: string;
  age_division: string | null;
  photo_url: string | null;
  jersey_number_preference: string | null;
  primary_position: string | null;
  secondary_position: string | null;
  bats: string | null;
  throws: string | null;
  school: string | null;
  grad_year: number | null;
  uniform_jersey_size: string | null;
  uniform_pant_size: string | null;
  uniform_hat_size: string | null;
  medical_notes: string | null;
  allergies: string | null;
  physician_name: string | null;
  physician_phone: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  status: PlayerStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type PlayerGuardian = {
  player_id: string;
  profile_id: string;
  relationship: string;
  is_primary: boolean;
  can_edit: boolean;
  created_at: string;
};

export type EmergencyContact = {
  id: string;
  player_id: string;
  name: string;
  relationship: string | null;
  phone: string;
  alt_phone: string | null;
  email: string | null;
  priority: number;
};

export type Team = {
  id: string;
  name: string;
  slug: string;
  age_division: string | null;
  season: string | null;
  description: string | null;
  logo_url: string | null;
  archived: boolean;
  created_at: string;
  updated_at: string;
};

export type TeamCoach = {
  team_id: string;
  profile_id: string;
  is_head: boolean;
  created_at: string;
};

export type TeamPlayer = {
  team_id: string;
  player_id: string;
  roster_type: RosterType;
  jersey_number: string | null;
  joined_at: string;
};

export type Group = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  archived: boolean;
  created_at: string;
};

export type OrgEvent = {
  id: string;
  type: EventType;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  arrival_time: string | null;
  location_name: string | null;
  location_address: string | null;
  maps_url: string | null;
  notes: string | null;
  uniform: string | null;
  rsvp_required: boolean;
  cancelled: boolean;
  /** Shared by every occurrence of a repeating event; null for one-offs. */
  series_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type EventAudience = {
  id: string;
  event_id: string;
  kind: AudienceType;
  team_id: string | null;
  group_id: string | null;
  player_id: string | null;
  profile_id: string | null;
};

export type EventAttachment = {
  id: string;
  event_id: string;
  file_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  created_at: string;
};

export type Attendance = {
  id: string;
  event_id: string;
  player_id: string;
  status: AttendanceStatus;
  note: string | null;
  responded_by: string | null;
  responded_at: string;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  notify_email: boolean;
  notify_sms: boolean;
  created_by: string | null;
  published_at: string;
  created_at: string;
};

export type AnnouncementAudience = {
  id: string;
  announcement_id: string;
  kind: AudienceType;
  team_id: string | null;
  group_id: string | null;
  player_id: string | null;
  profile_id: string | null;
};

export type PlayerEvaluation = {
  id: string;
  player_id: string;
  team_id: string | null;
  evaluator_id: string | null;
  evaluated_on: string;
  hitting: number | null;
  fielding: number | null;
  throwing: number | null;
  running: number | null;
  attitude: number | null;
  notes: string | null;
  created_at: string;
};

export type MessageThread = {
  id: string;
  subject: string;
  kind: MessageKind;
  replies_disabled: boolean;
  team_id: string | null;
  group_id: string | null;
  created_by: string | null;
  created_at: string;
  last_message_at: string;
};

export type ThreadParticipant = {
  thread_id: string;
  profile_id: string;
  archived: boolean;
  pinned: boolean;
  last_read_at: string | null;
};

export type Message = {
  id: string;
  thread_id: string;
  sender_id: string | null;
  body: string;
  system_kind: string | null;
  created_at: string;
};

export type MessageAttachment = {
  id: string;
  message_id: string;
  file_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
};

export type MessageRead = {
  message_id: string;
  profile_id: string;
  read_at: string;
};

export type OrgDocument = {
  id: string;
  title: string;
  description: string | null;
  category: DocumentCategory;
  file_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  requires_signature: boolean;
  team_id: string | null;
  archived: boolean;
  uploaded_by: string | null;
  created_at: string;
};

export type DocumentAudience = {
  id: string;
  document_id: string;
  kind: AudienceType;
  team_id: string | null;
  group_id: string | null;
  player_id: string | null;
  profile_id: string | null;
};

export type DocumentSignature = {
  id: string;
  document_id: string;
  profile_id: string;
  player_id: string | null;
  signed_name: string;
  signed_at: string;
  ip_address: string | null;
  user_agent: string | null;
};

export type Charge = {
  id: string;
  player_id: string | null;
  profile_id: string;
  type: ChargeType;
  description: string;
  amount_cents: number;
  currency: string;
  due_date: string | null;
  status: ChargeStatus;
  created_at: string;
  updated_at: string;
};

export type Payment = {
  id: string;
  charge_id: string | null;
  order_id: string | null;
  profile_id: string;
  amount_cents: number;
  currency: string;
  stripe_payment_intent_id: string | null;
  stripe_checkout_session_id: string | null;
  receipt_url: string | null;
  paid_at: string;
};

export type AutopaySettings = {
  profile_id: string;
  enabled: boolean;
  stripe_customer_id: string | null;
  stripe_payment_method_id: string | null;
  updated_at: string;
};

/** A custom question on a registration form, stored as JSON. */
export type RegistrationQuestion = {
  key: string;
  label: string;
  type: "text" | "textarea" | "select" | "checkbox";
  required?: boolean;
  options?: string[];
};

export type RegistrationForm = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  season: string | null;
  kind: string;
  fee_cents: number;
  capacity: number | null;
  opens_at: string | null;
  closes_at: string | null;
  required_document_ids: string[];
  questions: RegistrationQuestion[];
  active: boolean;
  created_at: string;
};

export type Registration = {
  id: string;
  form_id: string;
  player_id: string;
  submitted_by: string | null;
  status: RegistrationStatus;
  answers: Record<string, string>;
  charge_id: string | null;
  waitlist_position: number | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
};

export type StoreProduct = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  category: string;
  price_cents: number;
  image_url: string | null;
  /** Stripe Payment Link pasted by the admin — see /admin/store. */
  payment_link_url: string | null;
  is_gift_card: boolean;
  active: boolean;
  created_at: string;
};

export type StoreVariant = {
  id: string;
  product_id: string;
  name: string;
  sku: string | null;
  price_cents: number | null;
  stock: number | null;
  display_order: number;
};

export type Order = {
  id: string;
  profile_id: string;
  status: OrderStatus;
  subtotal_cents: number;
  total_cents: number;
  stripe_checkout_session_id: string | null;
  shipping_note: string | null;
  created_at: string;
};

export type OrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  name: string;
  variant_name: string | null;
  quantity: number;
  unit_price_cents: number;
};

export type Sponsor = {
  id: string;
  name: string;
  logo_url: string | null;
  website_url: string | null;
  tier: string;
  blurb: string | null;
  display_order: number;
  active: boolean;
  created_at: string;
};

export type MediaAlbum = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  team_id: string | null;
  cover_url: string | null;
  published: boolean;
  created_by: string | null;
  created_at: string;
};

export type MediaItem = {
  id: string;
  album_id: string;
  type: MediaType;
  file_path: string | null;
  external_url: string | null;
  caption: string | null;
  display_order: number;
  created_at: string;
};

export type CalendarToken = {
  profile_id: string;
  token: string;
  created_at: string;
};

export type NotificationLog = {
  id: string;
  channel: string;
  recipient: string;
  subject: string | null;
  body: string | null;
  status: string;
  error: string | null;
  profile_id: string | null;
  created_at: string;
};

// ---------------------------------------------------------------------------
// Composite shapes returned by the /lib data modules. These are what pages
// actually render, so they carry the joins the UI needs.
// ---------------------------------------------------------------------------

export type PlayerWithTeams = Player & {
  teams: Pick<Team, "id" | "name" | "slug">[];
  guardians: Pick<Profile, "id" | "first_name" | "last_name" | "email" | "phone">[];
};

export type EventWithAudience = OrgEvent & {
  audiences: EventAudience[];
  attachments?: EventAttachment[];
};

export type EventForPlayer = OrgEvent & {
  player_id: string;
  player_name: string;
  attendance: AttendanceStatus | null;
};

export type ThreadSummary = MessageThread & {
  participant: ThreadParticipant | null;
  unread_count: number;
  last_message_preview: string;
  last_sender_name: string;
};

export type ChargeWithPlayer = Charge & {
  player_name: string | null;
};

/** A single audience selection made in the UI, before it hits the database. */
export type AudienceSelection = {
  kind: AudienceType;
  team_id?: string | null;
  group_id?: string | null;
  player_id?: string | null;
  profile_id?: string | null;
};
