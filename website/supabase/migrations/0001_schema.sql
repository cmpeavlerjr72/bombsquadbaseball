-- ===========================================================================
-- Bomb Squad Baseball — core schema
--
-- Run order: 0001_schema.sql → 0002_rls.sql → 0003_storage.sql → seed.sql
--
-- Every table here maps to a numbered section of the client requirements
-- document (docs/bomb-squad-website-requirements.pdf); the section is noted
-- above each block so the schema stays traceable to the contract.
-- ===========================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

-- §21 Permissions & Roles
create type user_role as enum (
  'super_admin',
  'admin',
  'coach',
  'assistant_coach',
  'parent',
  'volunteer'
);

-- §2 Player Profiles / §3 Administrator Player Assignment
create type player_status as enum (
  'prospect',
  'registered',
  'active',
  'waitlist',
  'inactive',
  'archived'
);

-- §3 tournament-only roster assignments
create type roster_type as enum ('full', 'tournament_only');

-- §9 Event Management
create type event_type as enum (
  'practice',
  'game',
  'tournament',
  'meeting',
  'clinic',
  'fundraiser',
  'camp',
  'organization'
);

-- §11 Attendance
create type attendance_status as enum (
  'attending',
  'not_attending',
  'late',
  'unsure'
);

-- Shared targeting shape for events (§9), announcements (§12), documents (§14)
create type audience_type as enum (
  'organization',
  'team',
  'group',
  'player',
  'profile',
  'coaches'
);

-- §15 Payments
create type charge_type as enum (
  'registration',
  'dues',
  'tournament',
  'uniform',
  'merchandise',
  'donation'
);

create type charge_status as enum ('unpaid', 'paid', 'refunded', 'void');

-- §16 Registration
create type registration_status as enum (
  'submitted',
  'approved',
  'waitlisted',
  'rejected',
  'withdrawn'
);

-- §14 Document Center
create type document_category as enum (
  'waiver',
  'handbook',
  'policy',
  'medical',
  'player_agreement',
  'coach',
  'tournament',
  'other'
);

-- §17 Online Store
create type order_status as enum ('pending', 'paid', 'fulfilled', 'cancelled');

-- §13 Messaging — a conversation allows replies, an announcement may not
create type message_kind as enum ('conversation', 'announcement');

-- §19 Media
create type media_type as enum ('photo', 'video');

-- ---------------------------------------------------------------------------
-- Organization settings — single row, editable by admins at runtime.
-- Brand colors/logo live in code (app/globals.css, components/ui/Logo.tsx);
-- this holds only what staff must be able to change without a deploy.
-- ---------------------------------------------------------------------------
create table org_settings (
  id                boolean primary key default true constraint org_settings_singleton check (id),
  name              text not null default 'Bomb Squad Baseball',
  tagline           text not null default '',
  contact_email     citext,
  contact_phone     text,
  address_line1     text,
  address_city      text,
  address_state     text,
  address_zip       text,
  -- §2 Age division calculation. Travel baseball ages a player by how old
  -- they are on a fixed cutoff date; April 30 is the USSSA convention.
  -- Change these two values to re-age the whole organization.
  age_cutoff_month  smallint not null default 4 check (age_cutoff_month between 1 and 12),
  age_cutoff_day    smallint not null default 30 check (age_cutoff_day between 1 and 31),
  updated_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- §1 User Accounts / §21 Roles — profiles mirror auth.users 1:1
-- ---------------------------------------------------------------------------
create table profiles (
  id                    uuid primary key references auth.users(id) on delete cascade,
  email                 citext not null,
  first_name            text not null default '',
  last_name             text not null default '',
  phone                 text,
  role                  user_role not null default 'parent',
  avatar_url            text,
  -- §12/§13 notification preferences
  email_notifications   boolean not null default true,
  sms_opt_in            boolean not null default false,
  archived              boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index profiles_role_idx on profiles(role) where not archived;
create index profiles_email_idx on profiles(email);

-- §21 "Each role should have customizable permissions."
-- Permission keys are defined in lib/permissions.ts; this table stores the
-- admin-editable overrides so roles can be retuned without a deploy.
create table role_permissions (
  role        user_role not null,
  permission  text not null,
  allowed     boolean not null,
  updated_at  timestamptz not null default now(),
  primary key (role, permission)
);

-- ---------------------------------------------------------------------------
-- §2 Player Profiles
-- ---------------------------------------------------------------------------
create table players (
  id                      uuid primary key default gen_random_uuid(),
  first_name              text not null,
  last_name               text not null,
  preferred_name          text,
  date_of_birth           date not null,
  -- Denormalized from date_of_birth by trigger so admins can filter/sort by
  -- division in SQL. Never write this column directly.
  age_division            text,
  photo_url               text,
  jersey_number_preference text,
  primary_position        text,
  secondary_position      text,
  bats                    text,
  throws                  text,
  school                  text,
  grad_year               smallint,
  uniform_jersey_size     text,
  uniform_pant_size       text,
  uniform_hat_size        text,
  medical_notes           text,
  allergies               text,
  physician_name          text,
  physician_phone         text,
  insurance_provider      text,
  insurance_policy_number text,
  status                  player_status not null default 'prospect',
  notes                   text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index players_status_idx on players(status);
create index players_division_idx on players(age_division);
create index players_name_idx on players(last_name, first_name);

-- §1 "one account to manage multiple players" — and a player may have two
-- guardians (split households), so this is many-to-many.
create table player_guardians (
  player_id     uuid not null references players(id) on delete cascade,
  profile_id    uuid not null references profiles(id) on delete cascade,
  relationship  text not null default 'Parent/Guardian',
  is_primary    boolean not null default false,
  can_edit      boolean not null default true,
  created_at    timestamptz not null default now(),
  primary key (player_id, profile_id)
);

create index player_guardians_profile_idx on player_guardians(profile_id);

-- §2 Emergency contacts (separate rows: a player may list several)
create table emergency_contacts (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references players(id) on delete cascade,
  name          text not null,
  relationship  text,
  phone         text not null,
  alt_phone     text,
  email         citext,
  priority      smallint not null default 1
);

create index emergency_contacts_player_idx on emergency_contacts(player_id);

-- ---------------------------------------------------------------------------
-- §4 Team Management
-- ---------------------------------------------------------------------------
create table teams (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text not null unique,
  age_division  text,
  season        text,
  description   text,
  logo_url      text,
  archived      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index teams_archived_idx on teams(archived);

create table team_coaches (
  team_id     uuid not null references teams(id) on delete cascade,
  profile_id  uuid not null references profiles(id) on delete cascade,
  is_head     boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (team_id, profile_id)
);

create index team_coaches_profile_idx on team_coaches(profile_id);

create table team_players (
  team_id        uuid not null references teams(id) on delete cascade,
  player_id      uuid not null references players(id) on delete cascade,
  roster_type    roster_type not null default 'full',
  jersey_number  text,
  joined_at      timestamptz not null default now(),
  primary key (team_id, player_id)
);

create index team_players_player_idx on team_players(player_id);

-- ---------------------------------------------------------------------------
-- §5 Custom Groups — unlimited, and members may belong to many at once.
-- Groups can hold players (Pitchers, Catchers) or adults (Board Members,
-- Volunteers), so both membership tables exist.
-- ---------------------------------------------------------------------------
create table groups (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  slug         text not null unique,
  description  text,
  archived     boolean not null default false,
  created_at   timestamptz not null default now()
);

create table group_players (
  group_id   uuid not null references groups(id) on delete cascade,
  player_id  uuid not null references players(id) on delete cascade,
  primary key (group_id, player_id)
);

create table group_profiles (
  group_id    uuid not null references groups(id) on delete cascade,
  profile_id  uuid not null references profiles(id) on delete cascade,
  primary key (group_id, profile_id)
);

-- ---------------------------------------------------------------------------
-- §9 Event Management
-- ---------------------------------------------------------------------------
create table events (
  id                uuid primary key default gen_random_uuid(),
  type              event_type not null,
  title             text not null,
  description       text,
  event_date        date not null,
  start_time        time,
  end_time          time,
  arrival_time      time,
  location_name     text,
  location_address  text,
  maps_url          text,
  notes             text,
  uniform           text,
  rsvp_required     boolean not null default true,
  cancelled         boolean not null default false,
  created_by        uuid references profiles(id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index events_date_idx on events(event_date);
create index events_type_idx on events(type);

-- §9 "Send events to: individual players, teams, multiple teams, custom
-- groups, coaches, entire organization" — one row per target.
create table event_audiences (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events(id) on delete cascade,
  kind        audience_type not null,
  team_id     uuid references teams(id) on delete cascade,
  group_id    uuid references groups(id) on delete cascade,
  player_id   uuid references players(id) on delete cascade,
  profile_id  uuid references profiles(id) on delete cascade,
  constraint event_audience_target check (
    (kind = 'organization' and team_id is null and group_id is null and player_id is null and profile_id is null) or
    (kind = 'coaches'      and team_id is null and group_id is null and player_id is null and profile_id is null) or
    (kind = 'team'         and team_id is not null) or
    (kind = 'group'        and group_id is not null) or
    (kind = 'player'       and player_id is not null) or
    (kind = 'profile'      and profile_id is not null)
  )
);

create index event_audiences_event_idx on event_audiences(event_id);
create index event_audiences_team_idx on event_audiences(team_id);

create table event_attachments (
  id           uuid primary key default gen_random_uuid(),
  event_id     uuid not null references events(id) on delete cascade,
  file_path    text not null,
  file_name    text not null,
  mime_type    text,
  size_bytes   bigint,
  uploaded_by  uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- §11 Attendance
-- ---------------------------------------------------------------------------
create table attendance (
  id            uuid primary key default gen_random_uuid(),
  event_id      uuid not null references events(id) on delete cascade,
  player_id     uuid not null references players(id) on delete cascade,
  status        attendance_status not null,
  note          text,
  responded_by  uuid references profiles(id) on delete set null,
  responded_at  timestamptz not null default now(),
  unique (event_id, player_id)
);

create index attendance_player_idx on attendance(player_id);

-- ---------------------------------------------------------------------------
-- §12 Announcements
-- ---------------------------------------------------------------------------
create table announcements (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  body          text not null,
  pinned        boolean not null default false,
  notify_email  boolean not null default false,
  notify_sms    boolean not null default false,
  created_by    uuid references profiles(id) on delete set null,
  published_at  timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

create index announcements_published_idx on announcements(published_at desc);

create table announcement_audiences (
  id               uuid primary key default gen_random_uuid(),
  announcement_id  uuid not null references announcements(id) on delete cascade,
  kind             audience_type not null,
  team_id          uuid references teams(id) on delete cascade,
  group_id         uuid references groups(id) on delete cascade,
  player_id        uuid references players(id) on delete cascade,
  profile_id       uuid references profiles(id) on delete cascade
);

create index announcement_audiences_ann_idx on announcement_audiences(announcement_id);

-- ---------------------------------------------------------------------------
-- §7 Coach Dashboard — player evaluations
-- ---------------------------------------------------------------------------
create table player_evaluations (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references players(id) on delete cascade,
  team_id       uuid references teams(id) on delete set null,
  evaluator_id  uuid references profiles(id) on delete set null,
  evaluated_on  date not null default current_date,
  hitting       smallint check (hitting between 1 and 5),
  fielding      smallint check (fielding between 1 and 5),
  throwing      smallint check (throwing between 1 and 5),
  running       smallint check (running between 1 and 5),
  attitude      smallint check (attitude between 1 and 5),
  notes         text,
  created_at    timestamptz not null default now()
);

create index player_evaluations_player_idx on player_evaluations(player_id);

-- ---------------------------------------------------------------------------
-- §13 Messaging + Internal Messaging / Email System
-- Personal email addresses are never exposed: everything routes through
-- profile ids, and the external mail adapter only ever sees one recipient.
-- ---------------------------------------------------------------------------
create table message_threads (
  id                uuid primary key default gen_random_uuid(),
  subject           text not null,
  kind              message_kind not null default 'conversation',
  -- Admin can turn an announcement-type thread into read-only.
  replies_disabled  boolean not null default false,
  team_id           uuid references teams(id) on delete set null,
  group_id          uuid references groups(id) on delete set null,
  created_by        uuid references profiles(id) on delete set null,
  created_at        timestamptz not null default now(),
  last_message_at   timestamptz not null default now()
);

create index message_threads_last_msg_idx on message_threads(last_message_at desc);

-- "Messages tied to teams/groups so recipients automatically update based on
-- roster assignments" — team/group threads resolve members at read time via
-- the RLS policy; explicit participants are stored for direct threads and for
-- per-user state (archived, pinned, last read).
create table thread_participants (
  thread_id     uuid not null references message_threads(id) on delete cascade,
  profile_id    uuid not null references profiles(id) on delete cascade,
  archived      boolean not null default false,
  pinned        boolean not null default false,
  last_read_at  timestamptz,
  primary key (thread_id, profile_id)
);

create index thread_participants_profile_idx on thread_participants(profile_id);

create table messages (
  id          uuid primary key default gen_random_uuid(),
  thread_id   uuid not null references message_threads(id) on delete cascade,
  sender_id   uuid references profiles(id) on delete set null,
  body        text not null,
  -- Set for messages generated by the app (registrations, payments, roster
  -- changes, schedule changes) rather than typed by a person.
  system_kind text,
  created_at  timestamptz not null default now()
);

create index messages_thread_idx on messages(thread_id, created_at);

create table message_attachments (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid not null references messages(id) on delete cascade,
  file_path   text not null,
  file_name   text not null,
  mime_type   text,
  size_bytes  bigint
);

-- §13 "Admin can see delivery/read status"
create table message_reads (
  message_id  uuid not null references messages(id) on delete cascade,
  profile_id  uuid not null references profiles(id) on delete cascade,
  read_at     timestamptz not null default now(),
  primary key (message_id, profile_id)
);

-- ---------------------------------------------------------------------------
-- §14 Document Center
-- ---------------------------------------------------------------------------
create table documents (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null,
  description         text,
  category            document_category not null default 'other',
  file_path           text not null,
  file_name           text not null,
  mime_type           text,
  size_bytes          bigint,
  requires_signature  boolean not null default false,
  team_id             uuid references teams(id) on delete set null,
  archived            boolean not null default false,
  uploaded_by         uuid references profiles(id) on delete set null,
  created_at          timestamptz not null default now()
);

create index documents_category_idx on documents(category) where not archived;

create table document_audiences (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references documents(id) on delete cascade,
  kind         audience_type not null,
  team_id      uuid references teams(id) on delete cascade,
  group_id     uuid references groups(id) on delete cascade,
  player_id    uuid references players(id) on delete cascade,
  profile_id   uuid references profiles(id) on delete cascade
);

create index document_audiences_doc_idx on document_audiences(document_id);

-- §14 Electronic signatures — the audit trail is the point, so IP and user
-- agent are captured alongside the typed name.
create table document_signatures (
  id           uuid primary key default gen_random_uuid(),
  document_id  uuid not null references documents(id) on delete cascade,
  profile_id   uuid not null references profiles(id) on delete cascade,
  player_id    uuid references players(id) on delete cascade,
  signed_name  text not null,
  signed_at    timestamptz not null default now(),
  ip_address   text,
  user_agent   text,
  unique (document_id, profile_id, player_id)
);

create index document_signatures_profile_idx on document_signatures(profile_id);

-- ---------------------------------------------------------------------------
-- §15 Payments — a charge is money owed; a payment is money received.
-- Keeping them separate is what makes outstanding balances and partial
-- payment history possible.
-- ---------------------------------------------------------------------------
create table charges (
  id                 uuid primary key default gen_random_uuid(),
  player_id          uuid references players(id) on delete set null,
  profile_id         uuid not null references profiles(id) on delete cascade,
  type               charge_type not null,
  description        text not null,
  amount_cents       integer not null check (amount_cents >= 0),
  currency           text not null default 'usd',
  due_date           date,
  status             charge_status not null default 'unpaid',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index charges_profile_idx on charges(profile_id, status);
create index charges_player_idx on charges(player_id);

create table payments (
  id                          uuid primary key default gen_random_uuid(),
  charge_id                   uuid references charges(id) on delete set null,
  order_id                    uuid,
  profile_id                  uuid not null references profiles(id) on delete cascade,
  amount_cents                integer not null,
  currency                    text not null default 'usd',
  stripe_payment_intent_id    text,
  stripe_checkout_session_id  text unique,
  receipt_url                 text,
  paid_at                     timestamptz not null default now()
);

create index payments_profile_idx on payments(profile_id, paid_at desc);

-- §15 Auto-pay — stores only Stripe references, never card data.
create table autopay_settings (
  profile_id                uuid primary key references profiles(id) on delete cascade,
  enabled                   boolean not null default false,
  stripe_customer_id        text,
  stripe_payment_method_id  text,
  updated_at                timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- §16 Registration
-- ---------------------------------------------------------------------------
create table registration_forms (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text not null unique,
  description   text,
  season        text,
  -- 'registration' for full season signup, 'tryout' for tryout signup
  kind          text not null default 'registration',
  fee_cents     integer not null default 0,
  capacity      integer,
  opens_at      timestamptz,
  closes_at     timestamptz,
  -- Documents that must be signed before the registration can be approved.
  required_document_ids uuid[] not null default '{}',
  -- Extra questions rendered by the form builder, as [{key,label,type,...}]
  questions     jsonb not null default '[]'::jsonb,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table registrations (
  id                 uuid primary key default gen_random_uuid(),
  form_id            uuid not null references registration_forms(id) on delete cascade,
  player_id          uuid not null references players(id) on delete cascade,
  submitted_by       uuid references profiles(id) on delete set null,
  status             registration_status not null default 'submitted',
  answers            jsonb not null default '{}'::jsonb,
  charge_id          uuid references charges(id) on delete set null,
  waitlist_position  integer,
  reviewed_by        uuid references profiles(id) on delete set null,
  reviewed_at        timestamptz,
  created_at         timestamptz not null default now(),
  unique (form_id, player_id)
);

create index registrations_status_idx on registrations(status);

-- ---------------------------------------------------------------------------
-- §17 Online Store
-- ---------------------------------------------------------------------------
create table store_products (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  slug          text not null unique,
  description   text,
  category      text not null default 'merchandise',
  price_cents   integer not null check (price_cents >= 0),
  image_url     text,
  is_gift_card  boolean not null default false,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table store_variants (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references store_products(id) on delete cascade,
  name          text not null,
  sku           text,
  price_cents   integer,
  stock         integer,
  display_order smallint not null default 0
);

create index store_variants_product_idx on store_variants(product_id);

create table orders (
  id                          uuid primary key default gen_random_uuid(),
  profile_id                  uuid not null references profiles(id) on delete cascade,
  status                      order_status not null default 'pending',
  subtotal_cents              integer not null default 0,
  total_cents                 integer not null default 0,
  stripe_checkout_session_id  text unique,
  shipping_note               text,
  created_at                  timestamptz not null default now()
);

create index orders_profile_idx on orders(profile_id, created_at desc);

create table order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references orders(id) on delete cascade,
  product_id        uuid references store_products(id) on delete set null,
  variant_id        uuid references store_variants(id) on delete set null,
  name              text not null,
  variant_name      text,
  quantity          integer not null check (quantity > 0),
  unit_price_cents  integer not null
);

create index order_items_order_idx on order_items(order_id);

alter table payments
  add constraint payments_order_fk
  foreign key (order_id) references orders(id) on delete set null;

-- ---------------------------------------------------------------------------
-- §18 Sponsors — public-facing
-- ---------------------------------------------------------------------------
create table sponsors (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  logo_url       text,
  website_url    text,
  tier           text not null default 'supporter',
  blurb          text,
  display_order  smallint not null default 0,
  active         boolean not null default true,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- §19 Media — albums scoped to a team become that team's album
-- ---------------------------------------------------------------------------
create table media_albums (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  slug         text not null unique,
  description  text,
  team_id      uuid references teams(id) on delete set null,
  cover_url    text,
  -- Published albums are visible on the public site; unpublished are staff-only.
  published    boolean not null default false,
  created_by   uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table media_items (
  id             uuid primary key default gen_random_uuid(),
  album_id       uuid not null references media_albums(id) on delete cascade,
  type           media_type not null default 'photo',
  file_path      text,
  external_url   text,
  caption        text,
  display_order  smallint not null default 0,
  created_at     timestamptz not null default now(),
  constraint media_item_source check (file_path is not null or external_url is not null)
);

create index media_items_album_idx on media_items(album_id, display_order);

-- ---------------------------------------------------------------------------
-- §10 Calendar sync — a private, revocable token per user powers their
-- personal iCal feed URL for Google/Apple Calendar subscription.
-- ---------------------------------------------------------------------------
create table calendar_tokens (
  profile_id  uuid primary key references profiles(id) on delete cascade,
  token       text not null unique default encode(gen_random_bytes(24), 'hex'),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Outbound notification log — every email/SMS the app attempts, so staff can
-- prove an announcement went out and debug a provider failure.
-- ---------------------------------------------------------------------------
create table notification_log (
  id           uuid primary key default gen_random_uuid(),
  channel      text not null,
  recipient    text not null,
  subject      text,
  body         text,
  status       text not null default 'sent',
  error        text,
  profile_id   uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create index notification_log_created_idx on notification_log(created_at desc);

-- ===========================================================================
-- Triggers
-- ===========================================================================

-- Keep updated_at honest without every caller remembering to set it.
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on profiles
  for each row execute function set_updated_at();
create trigger players_updated_at before update on players
  for each row execute function set_updated_at();
create trigger teams_updated_at before update on teams
  for each row execute function set_updated_at();
create trigger events_updated_at before update on events
  for each row execute function set_updated_at();
create trigger charges_updated_at before update on charges
  for each row execute function set_updated_at();

-- §2 Age division calculation.
-- A player's baseball age is how old they are on the org's cutoff date for the
-- current season; the division is that age rounded up to the next even number
-- ("12U" covers 11 and 12 year olds). Ages above 14 are expressed by grad year
-- convention but 18U is the ceiling here.
create or replace function compute_age_division(dob date, cutoff_month smallint, cutoff_day smallint)
returns text
language plpgsql
immutable
as $$
declare
  cutoff  date;
  season  int;
  age     int;
  div     int;
begin
  if dob is null then
    return null;
  end if;

  -- The season's cutoff is the one in the current calendar year; if it has not
  -- happened yet the player is still playing last season's age.
  season := extract(year from current_date)::int;
  cutoff := make_date(season, cutoff_month, cutoff_day);
  if current_date < cutoff then
    cutoff := make_date(season - 1, cutoff_month, cutoff_day);
  end if;

  age := extract(year from age(cutoff, dob))::int;
  if age < 4 then
    return null;
  end if;

  div := age + (age % 2);          -- 11 -> 12, 12 -> 12, 13 -> 14
  if div > 18 then
    div := 18;
  end if;

  return div::text || 'U';
end;
$$;

create or replace function players_set_age_division()
returns trigger
language plpgsql
as $$
declare
  m smallint;
  d smallint;
begin
  select age_cutoff_month, age_cutoff_day into m, d from org_settings where id;
  new.age_division := compute_age_division(new.date_of_birth, coalesce(m, 4::smallint), coalesce(d, 30::smallint));
  return new;
end;
$$;

create trigger players_age_division
  before insert or update of date_of_birth on players
  for each row execute function players_set_age_division();

-- §1 A new auth user always gets a profile. Registration passes first/last
-- name through auth metadata so the profile is complete on first login.
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;

  insert into public.calendar_tokens (profile_id)
  values (new.id)
  on conflict (profile_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Bump a thread when a message lands so inboxes sort correctly.
create or replace function messages_touch_thread()
returns trigger
language plpgsql
as $$
begin
  update message_threads
     set last_message_at = new.created_at
   where id = new.thread_id;
  return new;
end;
$$;

create trigger messages_touch_thread_trg
  after insert on messages
  for each row execute function messages_touch_thread();
