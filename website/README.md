# Bomb Squad Baseball — Team Management Portal

A members portal for running a youth travel baseball organization: parent accounts and
player profiles, teams and custom groups, events with calendars and attendance, an
internal messaging inbox, a document centre with e-signatures, Stripe payments,
registration, a team store, sponsors, media galleries, and reporting.

Built with Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Supabase
(Postgres + Auth + Storage), and Stripe.

---

## Getting it running

### 1. Install

```bash
npm install
```

### 2. Create the Supabase project

In the [Supabase dashboard](https://supabase.com/dashboard), open the SQL editor and run
the migrations **in order**:

```
supabase/migrations/0001_schema.sql    -- tables, enums, triggers
supabase/migrations/0002_rls.sql       -- Row-Level Security (do not skip)
supabase/migrations/0003_storage.sql   -- storage buckets and their policies
supabase/seed.sql                      -- org settings row
```

`0002_rls.sql` is what enforces "parents see only their own players." The app will
appear to work without it and will leak every family's data to every account. Run it.

### 3. Configure the environment

```bash
cp .env.example .env.local
```

Fill in:

| Variable | Where to find it |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → Data API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | same page |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API Keys (**server only**) |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` locally |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys (use **test** keys while building) |
| `STRIPE_WEBHOOK_SECRET` | printed by `stripe listen`, see below |

Email and SMS default to a console driver that logs instead of sending, so you can build
and demo everything without picking a provider. To go live, set `EMAIL_PROVIDER=resend`
with `RESEND_API_KEY`, and/or `SMS_PROVIDER=twilio` with the Twilio credentials.

### 4. Point Supabase Auth at the app

Supabase → Authentication → URL Configuration:

- **Site URL:** `http://localhost:3000`
- **Redirect URLs:** add `http://localhost:3000/auth/callback`

Without the redirect URL, confirmation and password-reset links will bounce.

### 5. Run it

```bash
npm run dev     # http://localhost:3000
```

### 6. Make yourself an administrator

Register through the site like a normal parent, confirm your email, then run this once in
the Supabase SQL editor:

```sql
update profiles set role = 'super_admin' where email = 'you@example.com';
```

Every other role can be assigned from `/admin/people` after that.

### 7. Stripe webhooks (for payments)

Payments are only ever marked paid by the webhook — never by the browser returning from
Checkout. Locally:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Copy the printed `whsec_…` into `STRIPE_WEBHOOK_SECRET`. In production, add the same
endpoint in the Stripe dashboard and use the secret it gives you.

---

## Commands

```bash
npm run dev      # dev server
npm run build    # production build (type-checks too)
npm run start    # serve the production build
npm run lint     # eslint
```

---

## How the code is organised

```
proxy.ts              Session refresh + route guard (Next 16's middleware)
supabase/migrations   Schema, RLS, storage policies
app/(auth)            Login, register, password reset
app/(public)          Sponsors and media — the only anonymous pages
app/(portal)          Everything signed-in
app/api               Stripe webhook, iCal feeds, CSV exports
components/ui         Brand-agnostic primitives
components/portal     Shared app widgets (audience picker, RSVP row, calendar)
content/              ← the "change it here" layer: brand, nav, dropdown options
lib/                  Data access and business logic, UI-independent
lib/notify/           Email and SMS adapters
```

**Where to change things**

| Change | File |
|---|---|
| Brand colours | `app/globals.css` (`@theme` block) |
| Logo | `components/ui/Logo.tsx` |
| Org name, phone, address, social | `content/site.config.ts` |
| Sidebar navigation | `content/nav.ts` |
| Positions / uniform sizes | `content/baseball.ts` |
| Who can do what, by role | `lib/permissions.ts` (defaults) or `/admin/settings/roles` (overrides) |
| Age-division cutoff | `/admin/settings` |

---

## Two layers of authorization

This matters enough to state plainly:

1. **Row-Level Security** (`supabase/migrations/0002_rls.sql`) is the guarantee. Every
   table is scoped by role, guardianship, and roster membership in the database, so a
   missing check in a React component cannot leak another family's medical notes.
2. **`lib/auth.ts` helpers** (`requireProfile`, `requireAdmin`, `requirePermission`) turn
   a denial into a sensible redirect instead of an empty page.

When adding a feature, add both. Hiding a button is not access control.

The service-role client (`lib/supabase/admin.ts`) bypasses RLS entirely. It is used only
where there is no session to act as — the Stripe webhook, the token-authenticated
calendar feed, and sending messages to recipients the sender cannot read. Every call site
checks permissions first.

---

## Deployment (Render)

Deploy as a Node **Web Service**:

- Build command: `npm run build`
- Start command: `npm run start`
- Add every variable from `.env.example` in the Render dashboard
- Set `NEXT_PUBLIC_SITE_URL` to the real domain, and add `<domain>/auth/callback` to the
  Supabase redirect URL list
- Add `<domain>/api/stripe/webhook` as a Stripe webhook endpoint

Note that `NEXT_PUBLIC_*` values are baked in at build time, so changing them requires a
redeploy, not just a restart.

---

## Known gaps

Tracked in `../CLAUDE.md` §6:

- Photo, document-attachment, and message-attachment **upload pickers** (storage buckets
  and policies exist; the file inputs are only wired for the document centre)
- **Weekly** calendar view (monthly grid + mobile agenda are done)
- **Auto-pay** saved-card flow (the settings table exists)
- Registration **form-builder UI** (forms are created in SQL; custom questions render)
