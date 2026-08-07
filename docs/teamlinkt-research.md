# TeamLinkt Research (2026-07-27)

Product research on TeamLinkt (teamlinkt.com) — the app the client wants us to
mirror "but better." Feeds the feature roadmap in CLAUDE.md §6.

## What they are

All-in-one youth sports management platform: league/club admin platform (web,
`app.teamlinkt.com`) + team mobile app (iOS/Android, ~4.7★). 3,500+ orgs,
3.5M+ app users. AI assistant "Emi" builds registration forms, schedules, and
communications. Free core product; revenue = per-transaction payment fees +
in-app ads + $5/mo "Plus" consumer subscription + $425–795/yr admin bundles.

## Their feature set (the parts that matter to us)

- **Schedule/Events** — 9 event types (Game counts toward record, Exhibition
  doesn't; Practice, Meeting, Party, Training, Social, Tournament, Evaluation).
  Bulk import via iCal/spreadsheet. Reusable Locations and Opponents entities.
- **Availability/RSVP** — 3 states: Going / Not Going / Maybe, set by swiping
  on an event; players can attach a note explaining absence. Coaches get a push
  if availability changes on game day. Admins can message members filtered by
  availability. Season attendance exportable.
- **Chat** — auto-created "All Team Members" + "All Team Admins" chats, plus
  custom group chats. **App-only — no web chat** (major complaint).
- **Calendar sync** — per-user iCal subscription URL (Google/Apple/generic).
- **Polls** — question + options; 5 result-visibility modes (incl. Anonymous);
  settings can't be edited after creation; no deadlines/auto-close. Thin.
- **Tasks** — per-event assignments (snack duty, scorekeeping); admin-assigned
  only, no self-serve volunteer signup.
- **Registration** — form builder with templates + cloning; registration
  groups (divisions) with own fees/questions; waitlists + participant caps;
  custom questions incl. file upload; waivers as policy/agreement steps in the
  same form; early-bird/late fees; discount codes + automatic family discounts;
  payment plans (fixed or dynamic installments); Stripe checkout; incomplete
  registrations become "Prospects" with follow-up messaging; AI rostering.
- **Live scoring/standings/stats** — in-app scoring rolls up to league
  standings in real time.
- **Website builder, fundraising, shops, sponsor matching, hotel bookings,
  location bookings** — revenue add-ons; location bookings (≈ our cage
  rentals) is paywalled in a $425/yr bundle and not their core strength.

## Their weaknesses (our openings)

1. **Ads** — #1 complaint; undismissable ads even on paid registration forms.
2. Reliability — crashes, random team switching, phantom notifications.
3. **Chat is app-only**; no admin mobile app.
4. No true recurring events primitive.
5. Polls: not editable, no deadlines, no nudges.
6. Scheduler can't deconflict shared facilities across divisions.
7. Website builder weak on SEO (we already win here with Next.js SSR).
8. Stripe fund holds + no accounting sync frustrate treasurers.
9. Their most-praised trait is fast human live-chat support — the bar we're
   judged against on service.

## How we beat them

- **No ads, ever.** Clean experience is the pitch.
- Web-first: everything (incl. future chat) works in the browser + phone.
- First-class **cage booking** (their paywalled afterthought is our core).
- Real recurring events; editable polls with deadlines.
- Volunteer self-signup, not just admin-assigned tasks.
- Post-session feedback for cage rentals/lessons.
- SEO from server rendering (their known weak spot).

## Feature patterns worth copying directly

- 3-state RSVP (+ absence note later) with per-event headcounts.
- Game vs Exhibition distinction for standings math.
- iCal subscribe URLs per user/team.
- Registration: clone-able forms, waitlists, discount codes, family discounts,
  payment plans, waiver-in-form.
- "Prospect" follow-up for abandoned registrations.
