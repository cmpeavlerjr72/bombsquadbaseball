-- ===========================================================================
-- Bomb Squad Baseball — Row-Level Security
--
-- The requirements are explicit that "parents should only see information
-- relevant to their assigned players" (§6). That rule is enforced HERE, in the
-- database, not in the UI — so a missing check in a React component can never
-- leak another family's medical notes or phone numbers.
--
-- Helper functions are SECURITY DEFINER on purpose: they must read profiles
-- and rosters without themselves being filtered by the policies that call
-- them, which would recurse forever.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function my_role()
returns user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from profiles where id = auth.uid();
$$;

create or replace function is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role in ('super_admin', 'admin') from profiles where id = auth.uid()),
    false
  );
$$;

create or replace function is_coach()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role in ('coach', 'assistant_coach') from profiles where id = auth.uid()),
    false
  );
$$;

/** Admins and coaches — anyone on the organization's staff side. */
create or replace function is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select role in ('super_admin', 'admin', 'coach', 'assistant_coach')
       from profiles where id = auth.uid()),
    false
  );
$$;

/** Players this user is a guardian of. The backbone of parent scoping. */
create or replace function my_player_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select player_id from player_guardians where profile_id = auth.uid();
$$;

/** Teams this user coaches. */
create or replace function coached_team_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select team_id from team_coaches where profile_id = auth.uid();
$$;

/** Teams this user is connected to: ones they coach, plus their kids' teams. */
create or replace function my_team_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select team_id from team_coaches where profile_id = auth.uid()
  union
  select tp.team_id
    from team_players tp
    join player_guardians pg on pg.player_id = tp.player_id
   where pg.profile_id = auth.uid();
$$;

/** Groups this user is in directly, or through one of their players. */
create or replace function my_group_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select group_id from group_profiles where profile_id = auth.uid()
  union
  select gp.group_id
    from group_players gp
    join player_guardians pg on pg.player_id = gp.player_id
   where pg.profile_id = auth.uid();
$$;

/**
 * Shared audience test used by events, announcements, and documents.
 * Returns true when the signed-in user falls inside any of the audience rows
 * belonging to `p_id` in `p_table`.
 */
create or replace function audience_matches(p_table text, p_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  hit boolean;
begin
  execute format($q$
    select exists (
      select 1
        from %I a
       where a.%I = $1
         and (
              a.kind = 'organization'
           or (a.kind = 'coaches'  and is_staff())
           or (a.kind = 'team'     and a.team_id    in (select my_team_ids()))
           or (a.kind = 'group'    and a.group_id   in (select my_group_ids()))
           or (a.kind = 'player'   and a.player_id  in (select my_player_ids()))
           or (a.kind = 'profile'  and a.profile_id = auth.uid())
         )
    )
  $q$,
    case p_table
      when 'event'        then 'event_audiences'
      when 'announcement' then 'announcement_audiences'
      when 'document'     then 'document_audiences'
    end,
    case p_table
      when 'event'        then 'event_id'
      when 'announcement' then 'announcement_id'
      when 'document'     then 'document_id'
    end
  )
  into hit
  using p_id;

  return coalesce(hit, false);
end;
$$;

/** Can the signed-in user act on this player (own child, or staff)? */
create or replace function can_edit_player(p_player_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_admin()
      or exists (
           select 1 from player_guardians
            where player_id = p_player_id
              and profile_id = auth.uid()
              and can_edit
         );
$$;

/** Can the signed-in user see this player at all? */
create or replace function can_view_player(p_player_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select is_admin()
      or exists (
           select 1 from player_guardians
            where player_id = p_player_id and profile_id = auth.uid()
         )
      or exists (
           select 1 from team_players tp
            where tp.player_id = p_player_id
              and tp.team_id in (select coached_team_ids())
         );
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere. Default-deny: a table with RLS on and no matching
-- policy returns nothing, which is the failure mode we want.
-- ---------------------------------------------------------------------------
alter table org_settings          enable row level security;
alter table profiles              enable row level security;
alter table role_permissions      enable row level security;
alter table players               enable row level security;
alter table player_guardians      enable row level security;
alter table emergency_contacts    enable row level security;
alter table teams                 enable row level security;
alter table team_coaches          enable row level security;
alter table team_players          enable row level security;
alter table groups                enable row level security;
alter table group_players         enable row level security;
alter table group_profiles        enable row level security;
alter table events                enable row level security;
alter table event_audiences       enable row level security;
alter table event_attachments     enable row level security;
alter table attendance            enable row level security;
alter table announcements         enable row level security;
alter table announcement_audiences enable row level security;
alter table player_evaluations    enable row level security;
alter table message_threads       enable row level security;
alter table thread_participants   enable row level security;
alter table messages              enable row level security;
alter table message_attachments   enable row level security;
alter table message_reads         enable row level security;
alter table documents             enable row level security;
alter table document_audiences    enable row level security;
alter table document_signatures   enable row level security;
alter table charges               enable row level security;
alter table payments              enable row level security;
alter table autopay_settings      enable row level security;
alter table registration_forms    enable row level security;
alter table registrations         enable row level security;
alter table store_products        enable row level security;
alter table store_variants        enable row level security;
alter table orders                enable row level security;
alter table order_items           enable row level security;
alter table sponsors              enable row level security;
alter table media_albums          enable row level security;
alter table media_items           enable row level security;
alter table calendar_tokens       enable row level security;
alter table notification_log      enable row level security;

-- ---------------------------------------------------------------------------
-- Organization settings — everyone reads, admins write.
-- ---------------------------------------------------------------------------
create policy org_settings_read on org_settings
  for select using (true);
create policy org_settings_write on org_settings
  for update using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------------
-- §1/§21 Profiles
-- Staff can see the directory (they need parent contact info, §7). Parents see
-- themselves plus the coaches of their players' teams — not other parents.
-- ---------------------------------------------------------------------------
create policy profiles_self_read on profiles
  for select using (id = auth.uid());

create policy profiles_staff_read on profiles
  for select using (is_staff());

create policy profiles_coach_read on profiles
  for select using (
    exists (
      select 1 from team_coaches tc
       where tc.profile_id = profiles.id
         and tc.team_id in (select my_team_ids())
    )
  );

create policy profiles_self_update on profiles
  for update using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_admin_write on profiles
  for all using (is_admin()) with check (is_admin());

-- §21 Only admins tune the permission matrix; everyone reads it so the UI can
-- hide controls the user cannot use.
create policy role_permissions_read on role_permissions
  for select using (auth.uid() is not null);
create policy role_permissions_admin on role_permissions
  for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------------
-- §2/§3 Players
-- ---------------------------------------------------------------------------
create policy players_view on players
  for select using (can_view_player(id));

create policy players_guardian_update on players
  for update using (can_edit_player(id)) with check (can_edit_player(id));

create policy players_insert on players
  for insert with check (auth.uid() is not null);

create policy players_admin_all on players
  for all using (is_admin()) with check (is_admin());

create policy player_guardians_view on player_guardians
  for select using (profile_id = auth.uid() or can_view_player(player_id));
create policy player_guardians_insert on player_guardians
  for insert with check (profile_id = auth.uid() or is_admin());
create policy player_guardians_admin on player_guardians
  for all using (is_admin()) with check (is_admin());

create policy emergency_contacts_view on emergency_contacts
  for select using (can_view_player(player_id));
create policy emergency_contacts_write on emergency_contacts
  for all using (can_edit_player(player_id)) with check (can_edit_player(player_id));

-- ---------------------------------------------------------------------------
-- §4/§5 Teams and groups — readable org-wide (rosters are not secret to
-- members), writable by admins. Coaches may edit their own team's record.
-- ---------------------------------------------------------------------------
create policy teams_read on teams
  for select using (auth.uid() is not null);
create policy teams_admin on teams
  for all using (is_admin()) with check (is_admin());
create policy teams_coach_update on teams
  for update using (id in (select coached_team_ids()))
  with check (id in (select coached_team_ids()));

create policy team_coaches_read on team_coaches
  for select using (auth.uid() is not null);
create policy team_coaches_admin on team_coaches
  for all using (is_admin()) with check (is_admin());

create policy team_players_read on team_players
  for select using (auth.uid() is not null);
create policy team_players_admin on team_players
  for all using (is_admin()) with check (is_admin());

create policy groups_read on groups
  for select using (auth.uid() is not null);
create policy groups_admin on groups
  for all using (is_admin()) with check (is_admin());

create policy group_players_read on group_players
  for select using (auth.uid() is not null);
create policy group_players_admin on group_players
  for all using (is_admin()) with check (is_admin());

create policy group_profiles_read on group_profiles
  for select using (auth.uid() is not null);
create policy group_profiles_admin on group_profiles
  for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------------
-- §9/§10 Events — visible only to the audience they were sent to.
-- ---------------------------------------------------------------------------
create policy events_view on events
  for select using (is_staff() or audience_matches('event', id));

create policy events_staff_write on events
  for all using (is_staff()) with check (is_staff());

create policy event_audiences_view on event_audiences
  for select using (is_staff() or audience_matches('event', event_id));
create policy event_audiences_staff on event_audiences
  for all using (is_staff()) with check (is_staff());

create policy event_attachments_view on event_attachments
  for select using (is_staff() or audience_matches('event', event_id));
create policy event_attachments_staff on event_attachments
  for all using (is_staff()) with check (is_staff());

-- ---------------------------------------------------------------------------
-- §11 Attendance — parents answer for their own players; staff see everything.
-- ---------------------------------------------------------------------------
create policy attendance_view on attendance
  for select using (is_staff() or player_id in (select my_player_ids()));

create policy attendance_guardian_write on attendance
  for all using (can_edit_player(player_id)) with check (can_edit_player(player_id));

create policy attendance_staff_write on attendance
  for all using (is_staff()) with check (is_staff());

-- ---------------------------------------------------------------------------
-- §12 Announcements
-- ---------------------------------------------------------------------------
create policy announcements_view on announcements
  for select using (is_staff() or audience_matches('announcement', id));
create policy announcements_staff on announcements
  for all using (is_staff()) with check (is_staff());

create policy announcement_audiences_view on announcement_audiences
  for select using (is_staff() or audience_matches('announcement', announcement_id));
create policy announcement_audiences_staff on announcement_audiences
  for all using (is_staff()) with check (is_staff());

-- ---------------------------------------------------------------------------
-- §7 Player evaluations — coaching notes. Staff only, deliberately: these are
-- internal assessments and the requirements never place them on the parent
-- dashboard.
-- ---------------------------------------------------------------------------
create policy player_evaluations_staff on player_evaluations
  for all using (is_staff()) with check (is_staff());

-- ---------------------------------------------------------------------------
-- §13 Messaging — a user sees a thread if they are a participant, or if the
-- thread is addressed to a team/group they belong to (which is what makes
-- recipients follow roster changes automatically).
-- ---------------------------------------------------------------------------
create or replace function in_thread(p_thread_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
           select 1 from thread_participants
            where thread_id = p_thread_id and profile_id = auth.uid()
         )
      or exists (
           select 1 from message_threads t
            where t.id = p_thread_id
              and (
                   (t.team_id  is not null and t.team_id  in (select my_team_ids()))
                or (t.group_id is not null and t.group_id in (select my_group_ids()))
              )
         );
$$;

create policy message_threads_view on message_threads
  for select using (is_admin() or in_thread(id));
create policy message_threads_create on message_threads
  for insert with check (auth.uid() is not null);
create policy message_threads_update on message_threads
  for update using (is_admin() or created_by = auth.uid())
  with check (is_admin() or created_by = auth.uid());

create policy thread_participants_view on thread_participants
  for select using (is_admin() or profile_id = auth.uid() or in_thread(thread_id));
create policy thread_participants_self on thread_participants
  for update using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy thread_participants_insert on thread_participants
  for insert with check (auth.uid() is not null);
create policy thread_participants_admin on thread_participants
  for all using (is_admin()) with check (is_admin());

create policy messages_view on messages
  for select using (is_admin() or in_thread(thread_id));

-- Replies are blocked at the database level when an admin disables them, so a
-- crafted request cannot bypass the hidden reply box.
create policy messages_send on messages
  for insert with check (
    sender_id = auth.uid()
    and in_thread(thread_id)
    and (
      is_admin()
      or not exists (
        select 1 from message_threads t
         where t.id = thread_id and t.replies_disabled
      )
    )
  );

create policy message_attachments_view on message_attachments
  for select using (
    exists (select 1 from messages m where m.id = message_id and (is_admin() or in_thread(m.thread_id)))
  );
create policy message_attachments_insert on message_attachments
  for insert with check (
    exists (select 1 from messages m where m.id = message_id and m.sender_id = auth.uid())
  );

create policy message_reads_view on message_reads
  for select using (is_admin() or profile_id = auth.uid());
create policy message_reads_write on message_reads
  for insert with check (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- §14 Documents
-- ---------------------------------------------------------------------------
create policy documents_view on documents
  for select using (
    not archived and (is_staff() or audience_matches('document', id))
  );
create policy documents_staff on documents
  for all using (is_staff()) with check (is_staff());

create policy document_audiences_view on document_audiences
  for select using (is_staff() or audience_matches('document', document_id));
create policy document_audiences_staff on document_audiences
  for all using (is_staff()) with check (is_staff());

create policy document_signatures_view on document_signatures
  for select using (is_staff() or profile_id = auth.uid());
create policy document_signatures_sign on document_signatures
  for insert with check (profile_id = auth.uid());

-- ---------------------------------------------------------------------------
-- §15 Payments — families see their own money, admins see all of it.
-- Writes are server-side only (Stripe webhook uses the service role key), so
-- there is deliberately no client-facing insert/update policy for payments.
-- ---------------------------------------------------------------------------
create policy charges_view on charges
  for select using (is_admin() or profile_id = auth.uid());
create policy charges_admin on charges
  for all using (is_admin()) with check (is_admin());

create policy payments_view on payments
  for select using (is_admin() or profile_id = auth.uid());
create policy payments_admin on payments
  for all using (is_admin()) with check (is_admin());

create policy autopay_self on autopay_settings
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());
create policy autopay_admin_read on autopay_settings
  for select using (is_admin());

-- ---------------------------------------------------------------------------
-- §16 Registration
-- ---------------------------------------------------------------------------
create policy registration_forms_read on registration_forms
  for select using (active or is_staff());
create policy registration_forms_admin on registration_forms
  for all using (is_admin()) with check (is_admin());

create policy registrations_view on registrations
  for select using (is_staff() or player_id in (select my_player_ids()));
create policy registrations_submit on registrations
  for insert with check (can_edit_player(player_id));
create policy registrations_admin on registrations
  for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------------
-- §17 Store — the catalog is public; orders are private.
-- ---------------------------------------------------------------------------
create policy store_products_read on store_products
  for select using (active or is_admin());
create policy store_products_admin on store_products
  for all using (is_admin()) with check (is_admin());

create policy store_variants_read on store_variants
  for select using (true);
create policy store_variants_admin on store_variants
  for all using (is_admin()) with check (is_admin());

create policy orders_view on orders
  for select using (is_admin() or profile_id = auth.uid());
create policy orders_create on orders
  for insert with check (profile_id = auth.uid());
create policy orders_admin on orders
  for all using (is_admin()) with check (is_admin());

create policy order_items_view on order_items
  for select using (
    exists (select 1 from orders o where o.id = order_id and (is_admin() or o.profile_id = auth.uid()))
  );
create policy order_items_create on order_items
  for insert with check (
    exists (select 1 from orders o where o.id = order_id and o.profile_id = auth.uid())
  );
create policy order_items_admin on order_items
  for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------------
-- §18/§19 Sponsors and media — the public-facing parts of the site. Anonymous
-- visitors may read active sponsors and published albums.
-- ---------------------------------------------------------------------------
create policy sponsors_read on sponsors
  for select using (active or is_admin());
create policy sponsors_admin on sponsors
  for all using (is_admin()) with check (is_admin());

create policy media_albums_read on media_albums
  for select using (published or is_staff());
create policy media_albums_staff on media_albums
  for all using (is_staff()) with check (is_staff());

create policy media_items_read on media_items
  for select using (
    exists (select 1 from media_albums a where a.id = album_id and (a.published or is_staff()))
  );
create policy media_items_staff on media_items
  for all using (is_staff()) with check (is_staff());

-- ---------------------------------------------------------------------------
-- §10 Calendar tokens — strictly private to their owner.
-- ---------------------------------------------------------------------------
create policy calendar_tokens_self on calendar_tokens
  for all using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Notification log is an admin audit trail.
create policy notification_log_admin on notification_log
  for select using (is_admin());
