-- ===========================================================================
-- Bomb Squad Baseball — Storage buckets and policies
--
-- Anything involving a minor (player photos, medical forms, signed waivers,
-- team message attachments) lives in a PRIVATE bucket and is served through
-- short-lived signed URLs. Only the marketing-facing buckets — public photo
-- galleries and sponsor logos — are world-readable.
-- ===========================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('player-photos',      'player-photos',      false, 5242880,  array['image/jpeg','image/png','image/webp','image/heic']),
  ('avatars',            'avatars',            false, 5242880,  array['image/jpeg','image/png','image/webp']),
  ('documents',          'documents',          false, 26214400, array['application/pdf','image/jpeg','image/png']),
  ('event-attachments',  'event-attachments',  false, 26214400, null),
  ('message-attachments','message-attachments',false, 26214400, null),
  ('media',              'media',              true,  52428800, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime']),
  ('sponsors',           'sponsors',           true,  5242880,  array['image/jpeg','image/png','image/webp','image/svg+xml'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Player photos — guardians and staff only.
-- Path convention: player-photos/<player_id>/<filename>
-- ---------------------------------------------------------------------------
create policy "player photos readable by guardians and staff"
  on storage.objects for select
  using (
    bucket_id = 'player-photos'
    and (
      is_staff()
      or ((storage.foldername(name))[1])::uuid in (select my_player_ids())
    )
  );

create policy "player photos writable by guardians and staff"
  on storage.objects for insert
  with check (
    bucket_id = 'player-photos'
    and (
      is_admin()
      or can_edit_player(((storage.foldername(name))[1])::uuid)
    )
  );

create policy "player photos deletable by guardians and staff"
  on storage.objects for delete
  using (
    bucket_id = 'player-photos'
    and (
      is_admin()
      or can_edit_player(((storage.foldername(name))[1])::uuid)
    )
  );

-- ---------------------------------------------------------------------------
-- Avatars — path convention: avatars/<profile_id>/<filename>
-- ---------------------------------------------------------------------------
create policy "avatars readable by signed in users"
  on storage.objects for select
  using (bucket_id = 'avatars' and auth.uid() is not null);

create policy "avatars writable by owner"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1])::uuid = auth.uid()
  );

create policy "avatars deletable by owner"
  on storage.objects for delete
  using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1])::uuid = auth.uid()
  );

-- ---------------------------------------------------------------------------
-- Documents — every signed-in user may read; the `documents` table's own RLS
-- decides which files they are ever shown a link to. Staff upload.
-- ---------------------------------------------------------------------------
create policy "documents readable by signed in users"
  on storage.objects for select
  using (bucket_id = 'documents' and auth.uid() is not null);

create policy "documents writable by staff"
  on storage.objects for insert
  with check (bucket_id = 'documents' and is_staff());

create policy "documents deletable by staff"
  on storage.objects for delete
  using (bucket_id = 'documents' and is_staff());

-- ---------------------------------------------------------------------------
-- Event attachments — staff upload, signed-in users read.
-- ---------------------------------------------------------------------------
create policy "event attachments readable by signed in users"
  on storage.objects for select
  using (bucket_id = 'event-attachments' and auth.uid() is not null);

create policy "event attachments writable by staff"
  on storage.objects for insert
  with check (bucket_id = 'event-attachments' and is_staff());

create policy "event attachments deletable by staff"
  on storage.objects for delete
  using (bucket_id = 'event-attachments' and is_staff());

-- ---------------------------------------------------------------------------
-- Message attachments — any signed-in user can attach to a message they send;
-- reads are gated by the message_attachments table policy.
-- ---------------------------------------------------------------------------
create policy "message attachments readable by signed in users"
  on storage.objects for select
  using (bucket_id = 'message-attachments' and auth.uid() is not null);

create policy "message attachments writable by signed in users"
  on storage.objects for insert
  with check (bucket_id = 'message-attachments' and auth.uid() is not null);

-- ---------------------------------------------------------------------------
-- Public buckets — media galleries and sponsor logos. Readable by anyone
-- (including anonymous site visitors); only staff/admin can change them.
-- ---------------------------------------------------------------------------
create policy "media publicly readable"
  on storage.objects for select
  using (bucket_id = 'media');

create policy "media writable by staff"
  on storage.objects for insert
  with check (bucket_id = 'media' and is_staff());

create policy "media deletable by staff"
  on storage.objects for delete
  using (bucket_id = 'media' and is_staff());

create policy "sponsor logos publicly readable"
  on storage.objects for select
  using (bucket_id = 'sponsors');

create policy "sponsor logos writable by admins"
  on storage.objects for insert
  with check (bucket_id = 'sponsors' and is_admin());

create policy "sponsor logos deletable by admins"
  on storage.objects for delete
  using (bucket_id = 'sponsors' and is_admin());
