-- ===========================================================================
-- Bomb Squad Baseball — seed
--
-- Deliberately minimal. The old demo site shipped with fake teams and players;
-- this one starts empty so the client's first real registration is row one.
--
-- Role permission DEFAULTS are not seeded here: they live in
-- lib/permissions.ts so there is one obvious place to read them. The
-- role_permissions table stores only the admin's overrides.
-- ===========================================================================

-- Organization settings singleton. Update these from /admin/settings, or here
-- before first deploy.
insert into org_settings (id, name, tagline, contact_email, contact_phone)
values (
  true,
  'Bomb Squad Baseball',
  'Travel baseball built on development, discipline, and family.',
  null,
  null
)
on conflict (id) do nothing;


-- ---------------------------------------------------------------------------
-- FIRST ADMIN
--
-- Sign up through the website like a normal parent, then run this once in the
-- Supabase SQL editor, substituting the email you registered with. Every other
-- role can be assigned from the admin dashboard afterwards.
--
--   update profiles
--      set role = 'super_admin'
--    where email = 'you@example.com';
--
-- ---------------------------------------------------------------------------
