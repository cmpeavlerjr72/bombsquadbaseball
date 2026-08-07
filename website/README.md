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

There is a Blueprint at the repo root (`render.yaml`). In Render: **New → Blueprint**,
pick this repo, and it creates the service and prompts for the secrets.

To set it up by hand instead, create a **Web Service** with:

| Setting | Value |
|---|---|
| Runtime | Node |
| **Root Directory** | **`website`** ← the app is not at the repo root |
| Build command | `npm ci && npm run build` |
| Start command | `npm run start` |
| Health check path | `/login` |
| Region | Oregon (the Supabase project is in `us-west-2`) |

### Gotchas that will bite you

1. **Root Directory must be `website`.** Leave it blank and the build fails with "no
   package.json" — the repo root holds `/docs` and this app in `/website`.
2. **`NEXT_PUBLIC_*` values are compiled into the browser bundle at build time.**
   Changing one needs a full redeploy, not a restart. This is the usual cause of "I
   updated the env var and nothing happened."
3. **Health check on `/`** fails or flaps — `/` returns a 307 redirect. Use `/login`,
   which is always 200.
4. **Node 20.9+ is required** by Next 16. `NODE_VERSION` is pinned in the Blueprint and
   `engines.node` is set in `package.json`.
5. **Free plan spins down after ~15 minutes idle.** The first request afterwards takes
   roughly a minute. That also delays Stripe webhooks — Stripe retries, so payments are
   not lost, but they can take a few minutes to appear. Use the paid plan for production.

### After the first deploy

Your service gets a URL like `https://bombsquad-baseball.onrender.com`. Then:

1. Set `NEXT_PUBLIC_SITE_URL` to that URL (no trailing slash) and **redeploy** — see
   gotcha 2.
2. **Supabase → Authentication → URL Configuration:** set Site URL to the Render URL and
   add `<render-url>/auth/callback` to Redirect URLs. Without this, confirmation and
   password-reset links bounce.
3. **Supabase → Authentication → Emails / SMTP:** the built-in mailer only delivers to
   project team members and is rate-limited to a few messages an hour. Configure custom
   SMTP before real families register, or their confirmation emails silently never
   arrive.
4. **Stripe → Developers → Webhooks:** add `<render-url>/api/stripe/webhook`, subscribe
   to `checkout.session.completed`, and put the signing secret in
   `STRIPE_WEBHOOK_SECRET`.
5. Register through the site, then promote yourself:
   ```sql
   update profiles set role = 'super_admin' where email = 'you@example.com';
   ```

### Custom domain (bombsquadnation.com, registered at Squarespace)

**1. Render → Settings → Custom Domains.** Add both:

- `bombsquadnation.com`
- `www.bombsquadnation.com`

**2. Squarespace → Domains → bombsquadnation.com → DNS → DNS Settings.**

Delete the preset Squarespace records first — a domain bought there ships pointing at
Squarespace's own servers (`198.185.159.x` / `198.49.23.x`), and leaving them means the
domain keeps resolving there instead of to Render.

Then add:

| Host | Type | Value |
|---|---|---|
| `@` | A | `216.24.57.1` |
| `www` | CNAME | `bombsquad-baseball.onrender.com` |

Notes:

- Squarespace DNS has no `ALIAS`/`ANAME` support, which is why the apex uses an `A`
  record to Render's load balancer rather than pointing at the `onrender.com` name.
- **Delete any `AAAA` records.** Render is IPv4-only and a stale `AAAA` causes
  intermittent failures that are miserable to diagnose — browsers preferring IPv6 fail
  while everything else looks fine.
- Render issues the TLS certificate automatically once DNS resolves. Propagation is
  usually minutes, occasionally hours.

**3. Set `NEXT_PUBLIC_SITE_URL=https://bombsquadnation.com` in Render, then trigger a new
build** — not a restart. See gotcha 2 above.

**4. Supabase → Authentication → URL Configuration:**

- Site URL: `https://bombsquadnation.com`
- Redirect URLs: add `https://bombsquadnation.com/auth/callback` and
  `https://www.bombsquadnation.com/auth/callback`

Keep the `onrender.com` callback too if you still use that URL for testing.

**5. Stripe → Webhooks:** update the endpoint to
`https://bombsquadnation.com/api/stripe/webhook` when Stripe is switched on.

**6. Email sending domain.** `EMAIL_FROM` is set to `noreply@bombsquadnation.com`. Before
enabling a real provider, verify the domain with them and add their SPF/DKIM records in
Squarespace DNS — otherwise notification email is rejected or silently spam-filed.

---

## Known gaps

Tracked in `../CLAUDE.md` §6:

- Photo, document-attachment, and message-attachment **upload pickers** (storage buckets
  and policies exist; the file inputs are only wired for the document centre)
- **Weekly** calendar view (monthly grid + mobile agenda are done)
- **Auto-pay** saved-card flow (the settings table exists)
- Registration **form-builder UI** (forms are created in SQL; custom questions render)
