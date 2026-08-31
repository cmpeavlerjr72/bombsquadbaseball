# CLAUDE.md — Pratt Baseball Website

> This file is loaded automatically at the start of every Claude Code session in this
> folder. It is the single source of truth for **what we're building, how we build it,
> and the rules every session must follow.** Keep it current — if a decision changes,
> change it here.

---

## 1. Project Overview

We are building a **website for a company that rents out batting cages and manages
baseball teams.** This is **contracted, paid client work** — treat it as a
professional deliverable, not a prototype.

- **Client:** _Bomb Squad Baseball_ (confirm official legal/brand name) 🔲
- **What it is (as of 2026-08-07):** a **members portal** for running a youth travel
  baseball organization — parent/guardian accounts and player profiles, team and group
  administration, events with calendars and attendance, an internal messaging inbox,
  a document centre with e-signatures, Stripe payments, registration, a team store,
  and reporting. Two public pages only — **sponsors** and **media galleries** — both
  required by the contract. There is no public marketing site and **no batting-cage
  booking**: cage reservations are explicitly excluded (requirements §23).
- **Delivery:** the client dropped the five-phase plan on 2026-08-07 and asked for
  everything at once. One combined build, one acceptance. See §10.
- **Guiding reality:** the client *will* ask for changes and tweaks continuously.
  **Everything we build must be modular and easy to edit.** See §3.

---

## 2. Tech Stack (decided — do not change without discussion)

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router)** | Server-rendered → strong SEO + fast first load; handles both marketing and app in one tool. |
| Language | **TypeScript** | Catches breakage on refactors before the client sees it. Adopt gradually is fine. |
| Styling | **Tailwind CSS v4** | Brand tokens live in one place (`app/globals.css` `@theme`) → change once, applies everywhere. |
| Content | **Structured files** (`/content`) | Client data (teams, cages, pricing) separated from code; edits are fast and safe. |
| Hosting | **Render** | Runs the Next.js app as a Node **Web Service** (build `npm run build`, start `npm run start`); auto-deploys from Git. Supabase + Stripe are host-independent. |
| Database / Backend | **Supabase** (Postgres) | Client already runs Supabase → reuse it. Holds accounts, cage availability/bookings, and orders. Row-Level Security scopes each row to its owner. Mobile SDKs → reusable by a future native app. |
| Auth | **Supabase Auth** | Bundled with the DB above; RLS ties each row to the signed-in user. |
| Payments (later) | **Stripe** | Client already processes payments on Stripe. Plan: hosted **Checkout** + a webhook (Route Handler) that writes paid bookings to Supabase. |

**Future mobile app:** keep data access and business logic **decoupled from UI**
(in `/lib` and API routes), so a future native app can reuse the same backend instead
of reimplementing it. Don't bury logic inside React components.

---

## 3. Core Principle: MODULARITY (the most important rule)

The client will request tweaks forever. Optimize every decision for **"how easily can
this be changed later?"** Concretely:

- **One place to change one thing.** Brand colors, fonts, contact info, hours, nav
  links, pricing, team data — each lives in a single, obvious, well-named file. Never
  hard-code these values inside components.
- **Small, composable components.** Prefer many small components over large ones.
  A page is assembled from sections; a section from primitives.
- **Content ≠ code.** Text and data that the client might change live in `/content`,
  not inline in JSX.
- **No copy-paste duplication.** If it appears twice, extract it (component, util, or
  config). DRY is a modularity requirement here, not a nicety.
- **Design tokens over magic values.** Use Tailwind theme tokens (`bg-primary`), never
  raw hex codes scattered in markup.
- **Name for the client, not the developer.** `PricingTable`, `TeamRoster`,
  `CageBookingForm` — obvious names so the right file is easy to find months later.

When you (Claude) implement anything, briefly note *where the client would go to change
it later.* If a request would create duplication or hard-coding, flag it and propose the
modular alternative.

---

## 4. Project Structure (target layout)

All app code lives in **`/website`** (the repo root holds `/docs` and this file).

```
/website
  proxy.ts              # Next 16 replacement for middleware: session refresh + route guard
  /supabase
    /migrations         # 0001_schema.sql · 0002_rls.sql · 0003_storage.sql
    seed.sql            # org_settings only — no demo data, plus first-admin snippet
  /app                  # App Router — routing + layout only (thin)
    layout.tsx          # fonts, metadata, viewport. NO chrome — route groups own that.
    globals.css         # ← DESIGN TOKENS (@theme): colors, fonts. Tailwind v4.
    page.tsx            # signpost: /dashboard when signed in, else /login
    (auth)/             # login, register, forgot-password, reset-password, check-email
    (public)/           # sponsors, media, media/[slug] — the only anonymous pages
    (portal)/           # everything signed-in, wrapped in PortalShell
      dashboard/ calendar/ events/[id]/ players/ messages/ documents/
      payments/ store/ registration/ account/ coach/ admin/
    /api
      stripe/webhook/          # the ONLY place a charge is marked paid
      calendar/[token]/        # per-user iCal feed (Google + Apple sync)
      reports/[key]/           # CSV export
      attendance/[eventId]/export/
    auth/callback/ auth/signout/
  /components
    /ui                 # brand-agnostic primitives: Button, Card, Badge, Alert,
                        #   DataTable, StatCard, EmptyState, FormField, Logo 🔲
    /layout             # PortalShell + PortalNav (client drawer), PublicChrome
    /portal             # AudiencePicker, PlayerForm, EventRsvpRow, MonthCalendar
  /content              # ← THE "CHANGE IT HERE" LAYER
    site.config.ts      # brand name, contact, social 🔲
    nav.ts              # portal sidebar — add a page here, it appears for the right roles
    baseball.ts         # positions, uniform sizes, handedness dropdowns
  /lib                  # data access + business logic, UI-independent (mobile-ready)
    /supabase           # client.ts (browser) · server.ts · admin.ts (service role)
    env.ts              # validated env access — never read process.env elsewhere
    types.ts            # domain types mirroring the schema 1:1
    auth.ts             # getProfile / requireProfile / requireAdmin / requirePermission
    permissions.ts      # ← §21 permission keys + per-role DEFAULTS (source of truth)
    audiences.ts        # shared targeting for events/announcements/messages/documents
    players teams groups events attendance announcements messages
    documents payments registration store sponsors media reports evaluations
    stripe.ts ical.ts format.ts
    /notify             # email.ts + sms.ts adapters (console driver by default)
```

Server actions live in `actions.ts` next to each route and are thin wrappers over `/lib`.

Keep `/app` thin (routing + layout), push UI into `/components`, push data into
`/content`, push logic into `/lib`.

> **Two layers of authorization, on purpose.** Row-Level Security in
> `0002_rls.sql` is the guarantee — it is what makes "parents see only their own
> players" true even if a component forgets a check. The `require*` helpers in
> `lib/auth.ts` are what turn a denial into a sensible redirect. Always add both.

> **Tailwind v4 note:** there is no `tailwind.config.ts`. Colors/fonts are defined as
> CSS variables inside `@theme { … }` in `app/globals.css`, and used as utilities
> (`bg-primary`, `text-ink`, `border-border`, `bg-primary/10`). To rebrand, edit those
> hex values in one place.

---

## 5. Brand & Design Tokens

**Brand:** Bomb Squad · red / white / black (UGA-style). Colors are **working values** —
confirm exact hex/logo with the client. All tokens live in `app/globals.css` `@theme`.

| Token (CSS var / utility) | Value | Notes |
|---|---|---|
| `--color-primary` (`bg-primary`) | `#ba0c2f` | Bomb Squad red |
| `--color-primary-dark` | `#8e0a24` | hover / pressed |
| `--color-primary-light` | `#e11d3f` | accents on dark |
| `--color-ink` (`text-ink`) | `#0a0a0a` | near-black text + dark sections |
| `--color-muted` | `#5b5b5b` | secondary text |
| `--color-surface` | `#ffffff` | page / card background |
| `--color-surface-alt` | `#f6f6f7` | alternating sections |
| `--color-border` | `#e6e6e8` | hairlines |
| Heading / body font | Geist (scaffold default) 🔲 | swap in `app/layout.tsx` if client has a font |
| Logo | **real artwork, 2026-08-07** | `components/ui/Logo.tsx` → `/public/brand/*` |

**Brand assets.** Client-supplied originals are in `website/logos/` (JPGs with baked-in
backgrounds). The processed, background-removed, trimmed PNGs the app actually uses are
in `website/public/brand/`:

| File | What it is | Use on |
|---|---|---|
| `logo-primary.png` | bomb + BOMB SQUAD BASEBALL lockup | anything — white type, dark outline reads on both |
| `wordmark-on-light.png` | script wordmark, **dark** ink | light surfaces |
| `wordmark-on-dark.png` | script wordmark, **light** ink | dark surfaces (footer, email header) |
| `wordmark-red.png` | red-fill script alternate | unused, available |
| `monogram-b.png` | script B | favicon, app icons, tight squares |
| `og-image.png` | 1200×630 social share card | generated, referenced from root metadata |
| `jersey-front-back.png`, `hat.png` | uniform mockups | store product art |
| `team-badge-8u.png` | 8U 2026 team badge | `teams.logo_url` |
| `bunker.png` | "The Bunker" facility mark | **unused** — the facility has no page (cage booking is out of scope) |

The `Logo` component takes `variant` (`lockup` / `wordmark` / `monogram`), `onDark`, and
`height`. Naming says which SURFACE a mark belongs on, not what colour the ink is —
`wordmark-on-dark` is the light-ink one.

> Backgrounds were removed by flood-filling inward from the corners, not by
> thresholding light pixels — one wordmark has a white letter fill that a global
> "make white transparent" pass would have eaten.
>
> `app/favicon.ico` must be saved in **RGBA**; an RGB-encoded ICO fails the production
> build with "The PNG is not in RGBA format!" (it builds fine in dev, so this only
> surfaces at deploy time).
| Brand voice / tone | _TBD_ 🔲 | for marketing copy |

> To rebrand: edit the hex values in `app/globals.css` (one place) and swap
> `components/ui/Logo.tsx`. Nothing else hard-codes a color.

---

## 6. Feature List — the contract requirements

**Authoritative scope:** `docs/bomb-squad-website-requirements.pdf` (23 sections +
internal messaging appendix), reproduced as Exhibit A of
`docs/Bomb Squad Website Development Agreement (Single Delivery).docx`.

**2026-08-07: the client dropped the phased plan and asked for everything at once.**
The demo site (batting-cage marketing, offer letters, polls, local JSON store) was
deleted wholesale and rebuilt against Supabase. Cage booking is **out of scope** —
it is listed under the PDF's §23 Future Enhancements.

Checked = built and compiling against the real schema. Everything starts empty; there
is deliberately no seed data.

**§1 Accounts · §2 Profiles · §21 Roles**
- [x] Registration, login/logout, password reset, email verification (Supabase Auth)
- [x] One account manages multiple players; second guardian by email invite
- [x] Full player profile incl. medical, uniform sizes, emergency contacts
- [x] Age division computed from DOB (cutoff configurable in `/admin/settings`)
- [x] 6 roles + admin-editable permission matrix (`/admin/settings/roles`)
- [ ] Player photo upload UI (bucket + RLS exist; the picker is not wired)

**§3 Assignment · §4 Teams · §5 Groups · §8 Admin dashboard**
- [x] Unassigned list, bulk assign, move/remove, tournament-only rosters, search/filter
- [x] Prospect/Waitlist/Inactive status; teams create/edit/archive; coach assignment
- [x] Unlimited custom groups, multi-membership; admin control panel

**§9 Events · §10 Calendar · §11 Attendance · §6/§7 Dashboards**
- [x] 8 event types, every listed field, audience targeting, auto Google Maps link
- [x] Recurring events (daily/weekly/biweekly/monthly through a date, max 60; see 2026-08-30)
- [x] Month grid + mobile agenda; per-user iCal feed for Google/Apple sync
- [x] RSVP (attending/late/unsure/out), attendance sheet, CSV export, history
- [x] Parent dashboard (scoped to own players) and coach dashboard + evaluations
- [ ] Weekly calendar view (monthly + agenda only)
- [ ] Event file attachments upload UI (table + display exist)

**§12 Announcements · §13 Messaging**
- [x] Announcements to org/teams/groups with dashboard + email + SMS delivery
- [x] Internal inbox: no exposed emails, search, archive, pin, read receipts,
      admin-disabled replies, automatic system messages, audiences that follow rosters
- [ ] Message attachment upload UI (table + display exist)

**§14 Documents · §15 Payments · §16 Registration · §17 Store**
- [x] Upload, categories, private storage + signed URLs, e-signature with audit trail
- [x] Stripe Checkout + webhook, charges vs payments, balances, manual cash/cheque entry
      (checkout idle until the client ever supplies API keys — see 2026-08-30)
- [x] Registration + tryout forms, waitlist, approval blocked on unpaid/unsigned
- [x] Store catalog with size variants, per-product **Stripe Payment Link** checkout,
      manual mark-paid + fulfilment (no API keys — see 2026-08-30)
- [ ] Auto-pay (table exists; no saved-card flow) · [ ] registration form builder UI

**§18 Sponsors · §19 Media · §20 Reports · §22 Mobile**
- [x] Public tiered sponsor page; photo/video albums (public once published)
- [x] 6 reports, on-screen + CSV
- [x] Responsive throughout, one-click maps, quick RSVP, safe-area insets

**Excluded (§23 Future Enhancements — change-order territory)**
Cage reservations, private lessons, equipment checkout, volunteer scheduling,
fundraising tracker, development tracking, recruiting database, native mobile app,
QR check-in, live scores, weather alerts, push notifications.

---

## 7. Coding Conventions

- **TypeScript everywhere**; type content files and `/lib` functions. Avoid `any`.
- **Server Components by default**; add `"use client"` only when interactivity requires it.
- **Styling:** Tailwind utilities + theme tokens. No inline hex; no separate CSS files
  except `globals.css` and genuine one-offs.
- **Naming:** components `PascalCase`, files match component name, utils/`camelCase`.
- **Accessibility:** semantic HTML, alt text, labeled inputs, keyboard-navigable. A
  local business site should be usable by everyone.
- **Responsive & mobile-first:** most visitors are on phones.
- **Comments:** match the surrounding style; explain *why*, not *what*.

---

## 8. How Claude Should Work in This Repo

- **Default to modular.** Before writing code, decide where content/config/logic each
  belong (§3–4). Call out where the client edits it later.
- **Confirm scope on ambiguity.** This is client work — if a request is unclear or the
  feature list doesn't cover it, ask rather than guess.
- **Confirm before large/irreversible steps** (installing the project, adding paid
  services, deleting files, deploying).
- **Keep this file updated.** When we make a real decision (a color is chosen, a feature
  is confirmed, a library is added), record it here so future sessions inherit it.
- **Small, reviewable changes.** Prefer focused edits the user can follow over sweeping
  rewrites.

---

## 9. Commands

```
npm run dev     # start dev server → http://localhost:3000
npm run build   # production build (also type-checks + lints)
npm run start   # serve the production build
npm run lint    # eslint
```

---

## 10. Decision Log

Record notable decisions here with dates so the reasoning survives.

- **2026-07-23** — Chose **Next.js + TypeScript + Tailwind + file-based content** over a
  Vite/React SPA (SEO — the SPA renders a blank shell, bad for local search) and over
  Astro (project is genuinely app-like: booking, team dashboards, future accounts).
  Build with logic decoupled from UI to allow a possible future native mobile app.
- **2026-07-23** — Scaffolded the app (Next 16 / React 19 / **Tailwind v4**). Built a
  rough placeholder site: Home, About, Cages (+ pricing), Teams (index + per-team
  roster/schedule/record), Contact. Brand set to Bomb Squad red/white/black
  (`#ba0c2f`) as working values pending real logo/colors. Contact form and cage
  booking are placeholder UI only (not wired to a backend yet).
- **2026-07-23** — Backend decided: **Supabase (Postgres + Auth)** for accounts, cage
  availability/bookings, and app data — the client already runs Supabase, so we reuse it.
  **Stripe** confirmed as the payment processor (client already uses it); plan is hosted
  **Checkout** + a webhook (Next.js Route Handler) that records paid bookings in Supabase.
  All Supabase/Stripe access lives in `/lib` (typed data layer) + Route Handlers, kept out
  of components, so a future native app can reuse the same backend. Phasing: (1) fixed-price
  Payment Links / Checkout now, (2) Supabase DB + Auth when persistent bookings/accounts are
  needed, (3) cage availability/scheduling + memberships (Stripe Billing + Customer Portal).
- **2026-07-23** — **Hosting: Render** (previously assumed Vercel). Deploy the Next.js app as
  a Render **Web Service** (build `npm run build`, start `npm run start`), auto-deploying from
  Git. Next.js runs as a long-lived Node server here rather than Vercel's serverless/edge model
  — fine for us (Stripe webhooks + API routes are plain HTTP endpoints; Supabase/Stripe are
  host-independent). Scheduled jobs (e.g. booking reminders) can use Render Cron Jobs.
- **2026-07-23** — **Email — leaning Google Workspace** for staff mailboxes (professional,
  native to the client's existing Gmail), with free Gmail/forwarding as the fallback. **This is
  the client's call** since they pay the monthly fee — treat as tentative until confirmed 🔲.
  Separately, **automated/transactional app email** (booking confirmations, receipts, Supabase
  Auth emails) will use a dedicated email API — provider TBD; logic to live in `/lib/email.ts`
  and be called from Route Handlers, not components.
- **2026-07-27** — **Client feature list received** (see §6): accounts, tryout
  registration → mailing list, coach-assigned offer letters, per-team scheduling,
  member polls; mirror TeamLinkt but better (teardown in `docs/teamlinkt-research.md`).
  Built working demos of all of it on a **local JSON store** (`lib/store.ts` →
  `data/db.json`, gitignored; seed in `lib/seed.ts` — delete db.json to reset) so the
  client can click real flows before we wire Supabase. **The store is the swap point:**
  pages/actions only call the typed modules in `/lib`, so moving to Supabase touches
  `lib/store.ts` + `lib/auth.ts` only. 🔲 Demo auth: players sign in with email only;
  coach portal uses shared access code `bombsquad` (override via `COACH_ACCESS_CODE`
  env var) — both replaced by Supabase Auth + roles before launch. Demo accounts:
  `demo@example.com` (pending offer to accept), `mason.clark@example.com` (12U Fuse
  member — can RSVP + vote). Membership = accepted offer; content-file rosters remain
  the display roster until real data flows.
- **2026-08-03** — **Written requirements + contract drafted.** Client delivered the full
  requirements PDF (`docs/bomb-squad-website-requirements.pdf`). Drafted a
  **Software Development Agreement** (`docs/Bomb Squad Website Development Agreement.docx`),
  modeled on the Blackwell OS agreement (MVPeavLLC/LogansApp): **fixed fee $500**, paid as
  **5 milestone payments of $100**, each due on acceptance of a phase; 7-day review period;
  change orders for anything beyond Exhibit A; client owns recurring third-party costs
  (Supabase, Render, Stripe fees, email/SMS, domain) from first production deploy.
  Feature list broken into 5 phases (`docs/Bomb Squad Website - Phases of Development.docx`
  = Exhibit A): **1** Accounts & Player Foundation (accounts, player profiles, roles;
  responsive as a standing requirement) · **2** Teams, Groups & Administration (player
  assignment, team mgmt, custom groups, admin dashboard) · **3** Events, Calendars &
  Attendance (+ parent/coach dashboards) · **4** Communication & Documents (announcements,
  messaging, internal inbox/email system, document center) · **5** Payments, Registration &
  Community (Stripe, registration, store, sponsors, media, reports, final polish).
  The PDF's §23 "Future Enhancements" (incl. cage reservations, mobile app, push
  notifications) are **excluded** — change-order territory. **Phase 1 target completion
  date: August 14, 2026 (agreed).** Agreement is otherwise a draft: blanks remain for
  parties, effective date, Phase 2–5 dates, payment method, hourly rate, governing
  state 🔲. PDF version generated (docs/…Agreement.pdf) and Taildropped to the user's
  laptop 2026-08-03 for emailing.
- **2026-08-07** — **Phases dropped; demo deleted; rebuilt on Supabase.** The client
  asked for the whole feature list at once rather than in five phases. Consequences:
  - **The demo site is gone.** Deleted the batting-cage/pricing/marketing pages, the
    offer-letter and poll features, the local JSON store (`lib/store.ts`, `lib/seed.ts`,
    `data/db.json`), and all placeholder content. Kept only the UI primitives and the
    brand tokens. **Cage booking is out of scope** (PDF §23 Future Enhancements).
  - **Portal-first.** The site is now a members portal: `/` redirects to the dashboard
    or the login screen. The only anonymous pages are `/sponsors` and `/media`, both
    required by the contract (§18/§19). There is no public marketing home page.
  - **Supabase from day one** (not the deferred swap planned on 2026-07-27). Full schema
    + RLS + Storage policies in `website/supabase/migrations`. Demo auth is gone —
    real Supabase Auth with email verification and password reset.
  - **Stripe live in test mode** (Checkout + signed webhook). Email and SMS are adapters
    in `lib/notify/` with a console driver; set `EMAIL_PROVIDER=resend` /
    `SMS_PROVIDER=twilio` plus keys to go live. Provider still the client's call 🔲.
  - **Next.js upgraded 16.2.11 → 16.3.0** to clear 5 high-severity transitive advisories
    (postcss, sharp, js-yaml, brace-expansion). `npm audit` is now clean. Note Next 16
    conventions: `middleware.ts` is now **`proxy.ts`** exporting `proxy()`, and
    `cookies()`/`headers()`/`params`/`searchParams` are **all async**. The bundled docs
    in `node_modules/next/dist/docs/` are the reference — read them before assuming an
    API from memory.
  - **Contract rewritten to single delivery**:
    `docs/Bomb Squad Website Development Agreement (Single Delivery).docx` (+ the
    markdown source alongside it). Same $500 fixed fee, now **$150 deposit / $150
    progress / $200 on acceptance**, one 14-day review period, one target date, and a
    3-month warranty from acceptance. The five-phase docx and its agreement are kept
    for history but are superseded. **Still blank 🔲:** parties, effective date, target
    completion date, payment method, hourly maintenance rate, governing state.
  - **Not yet built** (see §6 for the full list): photo/attachment upload pickers, the
    weekly calendar view, auto-pay, and a registration form-builder UI.
- **2026-08-07** — **Supabase project connected and schema applied.** Project ref
  `asuleqaxcyysszgfzfpy`, region **us-west-2**. Verified live: 41 tables with RLS on
  **all 41**, 93 public + 20 storage policies, 13 enums, 7 storage buckets, the
  `auth.users` → `profiles` trigger, and the age-division trigger. Anonymous reads of
  `profiles`/`players`/`charges` return empty and anonymous inserts are rejected (42501).
  App smoke-tested against the live database: public pages render, protected routes
  redirect to `/login?next=…`, zero runtime errors.
  - **Connecting to Postgres is non-obvious for this project.** The direct host
    `db.<ref>.supabase.co` is **IPv6-only** and does not resolve from this machine, and
    this is a newer cluster using the **`aws-1-`** pooler prefix rather than `aws-0-`,
    so every standard connection string fails with "tenant/user not found". What works:
    ```
    host aws-1-us-west-2.pooler.supabase.com  port 5432 (session mode, not 6543)
    user postgres.asuleqaxcyysszgfzfpy        database postgres  ssl required
    ```
    Use port 5432 (session mode) for DDL — the 6543 transaction pooler cannot run all of it.
  - Code pushed to **https://github.com/cmpeavlerjr72/bombsquadbaseball** (branch `main`).
  - ✅ **Redirect URLs configured 2026-08-07** — see the entry below.
    ~~Note the **default Supabase SMTP only delivers to project team members and is
    rate-limited to a few emails per hour** — custom SMTP is required before real
    families register.~~ ✅ **Resolved 2026-08-30** — Resend custom SMTP (see below).
  - 🔲 Stripe keys not supplied yet; `/payments` and `/store` show a "not configured"
    notice and the checkout button is disabled until `STRIPE_SECRET_KEY` is set.
- **2026-08-07** — **First real signup, and the two bugs it exposed.** The client
  (Charles Pratt, `bullochbombsquad@outlook.com`) registered and confirmed his email,
  then could neither sign in nor reset his password. Two independent causes, both now
  fixed. Both are the kind that work perfectly in local dev and only fail in production.
  - **Supabase's Redirect URL allowlist was empty.** When `redirect_to` is not on the
    allowlist GoTrue does not error — it **silently discards it** and falls back to the
    bare Site URL, dropping our `/auth/callback` path and the `next` param with it. So
    the emailed link verified the one-time token, dumped the visitor on the home page,
    and the `code` never reached our callback. Now allowlisted for the apex, `www`, and
    `localhost:3000` under Authentication → URL Configuration.
  - **Our own redirects pointed at Render's internal address.** `app/auth/callback` and
    `app/auth/signout` built their redirects from `request.nextUrl.origin`, which behind
    Render's proxy is **`https://localhost:10000`** — the container's bind address, dead
    on the visitor's machine. This broke the success path too, so even a valid link would
    have failed. Both now use `publicEnv.siteUrl`, the same value `app/(auth)/actions.ts`
    uses to build the outbound `redirectTo`, so the two ends of the flow cannot drift
    apart. **Never build a redirect from `nextUrl.origin` in a Route Handler here.**
    `proxy.ts` is unaffected — its cloned-URL redirects resolve to the public host.
  - **Diagnosing auth without a dashboard:** the admin API answers most questions —
    `GET /auth/v1/admin/users` lists accounts with `email_confirmed_at`,
    `recovery_sent_at`, and `last_sign_in_at` (a null `last_sign_in_at` after a failed
    login means GoTrue rejected the credentials, not that our session handling broke).
    `POST /auth/v1/admin/generate_link` reveals the effective `redirect_to` **without
    sending an email** — the fastest way to test the allowlist. It returns an
    implicit-flow link though (tokens in the URL fragment), so it does not faithfully
    reproduce the PKCE `?code=` flow that real emails use.
  - **Passwords cannot be recovered** — bcrypt in `auth.users.encrypted_password`, one
    way, service-role key included. Reset or set a new one; never promise to look it up.
  - ⚠️ **PKCE is same-browser.** `resetPasswordForEmail` stores a code verifier in a
    cookie on the browser that requested it. Request on a laptop, open the email on a
    phone, and the exchange fails as "link expired." Expect this to confuse parents.
- **2026-08-30** — **Client feedback round: Payment Links, recurring events, real
  sponsor tiers + phone logo upload.** Migrations `0004`–`0006` written **and applied
  to the live database** the same day (via the aws-1 session pooler; password held by
  the user, not stored in the repo).
  - **Store: the client will not share Stripe API keys.** Checkout switched from
    API-created Checkout sessions to **Stripe Payment Links** he creates in his own
    dashboard and pastes per product in `/admin/store` (`store_products.payment_link_url`,
    migration 0004). The storefront is now per-product buy forms (variant + qty); clicking
    Buy records a `pending` order and redirects to the link with
    `?client_reference_id=<order id>&prefilled_email=…`, so he can match the payment in
    Stripe (the admin orders table shows the order-id prefix) and **manually mark orders
    paid / cancelled / fulfilled** — there is no webhook without keys. `checkoutCart` is
    gone; `/admin/store` gained a full per-product edit form (links are swappable
    anytime). Sizes: tell him to add a "Size" custom field on each Payment Link.
    **§15 payments checkout still uses the Stripe API** and stays in its disabled
    "not configured" state until keys ever arrive (manual cash/cheque recording works;
    the webhook's order branch is kept as dead code on purpose). Optional: each Payment
    Link's confirmation can redirect to `https://bombsquadnation.com/store?ordered=1`.
  - **Recurring events** (client request): materialized as ordinary `events` rows
    sharing a `series_id` (migration 0005) — calendar, RSVPs, attendance, and the iCal
    feed needed zero changes. New-event form has Repeats: daily / weekly / every 2 weeks
    / monthly (same day-of-month, short months skipped) through an inclusive end date,
    capped at 60; one batched insert + one notification for the whole series. Event
    detail page: staff can cancel/restore one occurrence or cancel this-and-later in the
    series (`cancelEventSeries`). ⚠️ 0005 must be applied before the code deploys —
    event inserts now always include `series_id`.
  - **Sponsor tiers are now the real ladder** from the client's packet (screenshot
    `docs/sponsor-tiers-2026-08-30.png`): Team Champion $1,000+ / Grand Slam $800 /
    Triple $600 / Double $400 / Single $200 + Family & Player sponsors. Labels, prices,
    and benefit lists live in **`content/sponsors.ts`** (THE edit file; tier keys need a
    migration, wording doesn't). Migration 0006 remapped the placeholder keys
    (diamond→team-champion, …; SA RECYCLING moved) and set default `single`. The public
    `/sponsors` page gained a "Become a sponsor" section (tier cards + mailto CTA).
  - **Sponsor logos upload from a phone** ("upload pictures from his phone instead of a
    URL"): file input (`accept="image/*"`) on `/admin/sponsors` for both new sponsors
    and a per-row replace-logo + tier-change control; server action uploads via the
    service-role client to the public `sponsors` bucket (timestamped paths — the bucket
    has no storage UPDATE policy), URL fallback kept. HEIC is rejected with a friendly
    message (iOS converts library picks to JPEG automatically). Required
    `experimental.serverActions.bodySizeLimit: "8mb"` in `next.config.ts` (Next default
    is 1 MB — this was silently capping document uploads too).
- **2026-08-30** — **Email is live: Resend custom SMTP.** Real families signing up hit
  Supabase's built-in mailer allowance (a few emails/hour) — signups themselves then
  fail with "email rate limit exceeded" (429, no account created; those people must
  retry). Fix, done same day:
  - **Resend** is the transactional email provider (free tier, 3k emails/month; fits
    the existing `lib/notify/email.ts` adapter). Domain `bombsquadnation.com` verified
    (DKIM/SPF); Supabase → Authentication → Emails → SMTP now points at
    `smtp.resend.com:465`, user `resend`, password = the Resend API key, sender
    `noreply@bombsquadnation.com` (display name "Bomb Squad Nation").
  - **Verified end-to-end**: triggered `POST /auth/v1/recover` and inspected the
    delivered message's headers in Gmail — dkim=pass (d=bombsquadnation.com), spf=pass,
    dmarc=pass, landed in inbox. The `X-Pm-Metadata-Project-Ref` header proves it left
    via the project's custom SMTP.
  - One casualty from the rate-limited era: a parent signed up 2026-08-27, never got
    the confirmation email, was stuck 3 days. Admin-confirmed via
    `PUT /auth/v1/admin/users/{id}` `{"email_confirm": true}` — safe because they set
    their own password at signup.
  - 🔲 **Unconfirmed**: raise Authentication → Rate Limits "emails per hour" (default
    30 once custom SMTP is on), and set `EMAIL_PROVIDER=resend` + `RESEND_API_KEY` on
    Render (separate from the Supabase side — without them, announcement/messaging
    emails still go to the console driver, i.e. nowhere) then redeploy.
- **2026-08-30** — **Parents could not add players — RLS vs `INSERT … RETURNING`.**
  First real parent to try `/players/new` hit a hard error; the admin account never
  did. Cause: `createPlayer` used `.insert(...).select().single()`, and Postgres
  applies the table's **SELECT policies to rows a RETURNING clause hands back**. The
  players SELECT policy is `can_view_player()` — guardian link or coach or admin —
  and the guardian link is only inserted *after* the player, so for a parent the
  insert itself failed (403, 42501 "new row violates row-level security policy").
  Admins pass via `players_admin_all`, which is why every admin-side test worked.
  Fix in `lib/players.ts`: generate the UUID in code, insert with no `.select()`
  (return=minimal), insert the `player_guardians` row, then read the player back.
  Reproduced and verified against the live DB with a throwaway parent account
  (old path 403 → new path 201/201/200, age trigger fired; test data deleted).
  **Rule: never `.insert().select()` on a table whose SELECT policy depends on a
  link row that doesn't exist yet** — audit candidates found and left alone
  because their callers are staff/admin: `documents.ts`, `messages.ts` (sender is
  a participant), `groups/teams/sponsors/store/registration` (admin-only).
