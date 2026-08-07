# SOFTWARE DEVELOPMENT AGREEMENT
## Bomb Squad Baseball — Team Management & Marketing Website

> **Revision note (2026-08-07):** This version replaces the five-phase structure at the
> Client's request. The Website is now delivered as a single combined build, and the
> payment schedule, delivery/acceptance terms, timeline, and warranty clauses have been
> restructured to match. The agreed scope in Exhibit A is unchanged in substance — the
> same features, no longer split into phases. Remaining blanks are marked 🔲.

### 1. Parties and Effective Date

This Software Development Agreement (this "Agreement") is entered into as of
______________________ (the "Effective Date") by and between:

**Developer:** _________________________________ ("Developer"); and

**Client:** _________________________________ ("Client"),

each a "Party" and together the "Parties."

### 2. Project Description

Developer agrees to design, develop, and deliver a custom website known as the "Bomb
Squad Baseball Website" (the "Website") for Client's youth baseball organization. The
Website consists of parent/guardian, coach, and administrator portals together with the
public-facing pages described in Exhibit A, implementing the features listed in Exhibit A
(the "Feature List").

The Website is built on the following technology stack: a Next.js (React, TypeScript) web
application styled with Tailwind CSS; a PostgreSQL database hosted on Supabase, with
Supabase also providing authentication and file/photo storage; Stripe for payment
processing; and hosting on Render as a web service. Developer may substitute technologies
of comparable capability where reasonably necessary, provided the functionality described
in Exhibit A is preserved. Development tooling used at Developer's discretion is provided
at Developer's own expense and is not a Client cost under Section 8.

### 3. Scope of Work

The scope of this Agreement consists solely and exactly of the features enumerated in
Exhibit A. Each feature will be delivered in working, functional condition with a clean,
professional, and visually consistent user interface reasonably consistent with the design
direction of the design documents provided by Client.

Where a listed feature name is general in nature (for example, "Reports," "Organization
news," or "Sponsor showcase"), the Parties will agree in writing (email is sufficient) on
the specific implementation of that feature before that feature is built. Such
clarifications refine, but do not expand, the scope of this Agreement.

**Visual design and revisions.** The visual standard for the Website is the
Client-approved design direction (the Bomb Squad brand — red, white, and black — together
with any mockups and design documents provided by Client). During the Review Period,
Developer will make requested cosmetic refinements at no charge, provided they are
consistent with that approved design direction. A change to the approved design direction
itself is additional work handled as a Change Order under Section 7.

**Platforms.** The deliverable under this Agreement is a responsive website, usable in
modern web browsers on phones, tablets, and desktop computers. Native iOS and Android
mobile applications are outside the scope of this Agreement (see the Future Enhancements
note in Exhibit A) and, if desired, will be the subject of a separate agreement and
additional cost.

### 4. Fee and Payment Schedule

The total fixed fee for all work under this Agreement is **$500.00 USD**.

Because the Website is delivered as a single combined build rather than in phases, the fee
is payable as follows:

| Payment | Amount | Due |
|---|---|---|
| Deposit | $150.00 USD | On the Effective Date, before work begins |
| Progress payment | $150.00 USD | On Developer's written notice that the accounts, player profiles, teams, groups, and administrator dashboard are functional and available for Client's use |
| Final payment | $200.00 USD | On acceptance of the completed Website under Section 5 |

Payment will be made by _________________________________ (payment method) 🔲 within
seven (7) days of the date each payment becomes due.

The progress payment is a checkpoint on the way to a single delivery, not a separate
deliverable: it does not start a Review Period and does not transfer ownership on its own
(see Section 9).

### 5. Delivery and Acceptance

The Website is "delivered" when Developer notifies Client that all Exhibit A features are
functional on the Website and available for Client's use. Client will then have **fourteen
(14) calendar days** (the "Review Period") to review the Website against the Exhibit A
Feature List.

The Review Period is fourteen days rather than seven because the entire Website is
reviewed at once rather than in phases.

If Client identifies a listed feature that does not function substantially as described,
Client will notify Developer in writing during the Review Period, and Developer will
correct the issue and redeliver at no additional charge. Each redelivery begins a new
seven (7) day Review Period limited to the items reported.

If Client does not provide such written notice within the Review Period, or begins using
the Website in day-to-day operations, the Website is deemed accepted.

### 6. Timeline and Client Cooperation

Target completion date for the complete Website: ______________________ 🔲

The Parties will agree on this date in writing (email is sufficient). Developer will keep
Client reasonably informed of progress and of any expected changes to the schedule.

Client will provide timely feedback, approvals, information, and materials reasonably
needed for the work — including brand assets, organization details, and access to Client's
existing Supabase and Stripe accounts. Delays caused by Client, including delayed
responses, unavailability, or late delivery of required information, extend the target
date by a corresponding amount and are not a breach by Developer.

### 7. Scope Limitation and Change Orders

This Agreement covers only the exact features listed in Exhibit A. Any feature, screen,
integration, report, redesign, or other work not expressly listed in Exhibit A is outside
the scope of this Agreement and of the $500.00 fixed fee, including work requested after
acceptance.

If Client requests work beyond Exhibit A, the Parties will agree in writing (email is
sufficient) on a description of the additional work, its additional cost, and its effect
on the schedule before that work begins (a "Change Order"). Developer has no obligation to
perform out-of-scope work without a Change Order, and declining out-of-scope work is not a
breach of this Agreement.

### 8. Third-Party Services and Recurring Costs

Operating the Website depends on third-party services that charge recurring or usage-based
fees. Beginning with the first production deployment of the Website and continuing
thereafter, all recurring, subscription, and usage-based costs of operating the Website are
the sole responsibility of Client. These include, but are not limited to:

- **Supabase** (database hosting, authentication, and file/photo storage) — a free tier is
  currently available; paid plans currently begin at approximately $25 per month and may be
  required as usage grows;
- **Website hosting on Render** (or a similar hosting service) — a free tier is currently
  available for testing; paid plans currently begin at approximately $7 per month and are
  recommended for production;
- **Stripe payment processing fees** — set by Stripe and deducted from each transaction
  (currently approximately 2.9% + $0.30 per successful card charge);
- **Transactional email delivery** (account, registration, and notification emails) — free
  tiers are currently available; paid plans apply as volume grows;
- **SMS/text-message fees**, if Client elects text-message notifications — per-message
  charges from an SMS provider (for example, Twilio); and
- **Domain name registration**, if a custom domain is desired (typically $10–$20 per year).

All third-party prices above are current estimates only and are set by the vendors, who may
change them at any time. Developer is not responsible or liable for third-party pricing,
price changes, billing, service outages, service discontinuation, or data loss caused by
third-party providers.

Account setup and ownership will be handled as follows:

- **Operational services** (Supabase, Render, Stripe, email/SMS providers, and similar):
  Developer will set these up on Client's behalf, or connect to Client's existing accounts
  (for example, Client's existing Supabase and Stripe accounts), and transfer any
  Developer-created account ownership and billing to Client at the first production
  deployment. From that transfer forward, the accounts and their costs are Client's
  responsibility, and Developer will retain the access needed to complete the work.
- **Domain and deployment:** the Website will be deployed to Render and served from a
  Render-provided URL until Client provides or purchases a custom domain; connecting a
  Client-owned domain is included in the work.

### 9. Intellectual Property

Upon Developer's receipt of the final payment under Section 4, ownership of the
deliverables (including source code authored by Developer for the Website) is assigned to
Client. Developer retains the right to use general knowledge, skills, techniques, and
generic code libraries that are not specific to Client's organization. Open-source
components remain governed by their respective licenses.

**Portfolio rights.** Developer retains the right to display and describe the Website —
including screenshots, demo recordings, and a general description of the project — in
Developer's portfolio and marketing materials and as work examples for prospective
customers, provided such materials do not reveal Client's non-public data (including player
and family personal information).

### 10. Warranty, Bug Fixes, and Post-Project Maintenance

For **three (3) months following acceptance** of the Website, Developer will correct, at no
charge, reproducible defects that cause any delivered Exhibit A feature to fail to function
substantially as described.

This warranty does not cover: issues caused by third-party services or outages; changes
made by anyone other than Developer; misuse; or requests that constitute new features or
changes (which are handled under Section 7). Except as stated in this Section, the Website
is provided "as is," and Developer disclaims all other warranties, express or implied.

Ongoing maintenance after the warranty period — including updates for new browser versions,
third-party service changes, dependency and framework upgrades, and hosting requirement
changes — is not included in the fixed fee. If desired, such maintenance will be provided
under a separate arrangement at Developer's rate of $______________ 🔲 per hour, or as
otherwise agreed in writing.

### 11. Limitation of Liability

Neither Party will be liable to the other for indirect, incidental, consequential, or
punitive damages, including lost profits or lost business, arising out of or related to this
Agreement. Developer's total aggregate liability under this Agreement will not exceed the
total fees actually paid by Client to Developer under this Agreement.

### 12. Termination

Either Party may terminate this Agreement with fourteen (14) days' written notice. Upon
termination:

(a) all payments already made are non-refundable and compensate Developer for work performed
through the date of termination;

(b) Client will pay for work reasonably completed but not yet invoiced as of the termination
date, prorated against the total fixed fee;

(c) upon receipt of the payments described in (b), Developer will deliver the
work-in-progress and assign ownership of the work completed to that point under Section 9;
and

(d) neither Party will have further obligations except those that by their nature survive
(Sections 8–13).

### 13. General Terms

**Independent Contractor.** Developer is an independent contractor, not an employee,
partner, or agent of Client.

**Entire Agreement.** This Agreement, including Exhibit A, is the entire agreement between
the Parties regarding its subject matter and supersedes all prior discussions and
understandings, including any prior phase-based version of this Agreement.

**Amendments.** Any amendment to this Agreement must be in a writing signed by both Parties
(Change Orders may be agreed by email under Section 7).

**Confidentiality.** Developer will make every reasonable effort to keep Client's non-public
information — including player and family personal information, contact lists, and financial
data — confidential, and will use it only to perform this Agreement.

**Severability.** If any provision of this Agreement is held unenforceable, the remaining
provisions remain in full effect.

**Governing Law.** This Agreement is governed by the laws of the State of ______________ 🔲,
without regard to conflict-of-law principles.

### 14. Signatures

By signing below, each Party agrees to the terms of this Agreement, including the Feature
List in Exhibit A.

**DEVELOPER**

Signature: _________________________________

Printed Name: _________________________________

Date: ______________________

**CLIENT**

Signature: _________________________________

Printed Name: _________________________________

Date: ______________________

---

## Exhibit A — Agreed Feature List (Scope of Work)

The following Feature List is reproduced from the Client-provided "Bomb Squad Baseball
Website Requirements" document and constitutes the entire agreed scope of this Agreement.
It is delivered as a single combined build. Grouping below is for readability only and
carries no delivery or payment significance.

### Accounts, Profiles, and Roles

**User Accounts**
- Parent/Guardian account registration
- Secure login/logout
- Password reset
- Email verification
- Ability for one account to manage multiple players

**Player Profiles**
- Add/Edit player information
- Date of birth
- Age division calculation
- Parent/Guardian information
- Emergency contacts
- Medical notes
- Uniform sizes
- Jersey number preference
- Primary/Secondary positions
- Player photo
- Registration status

**Permissions & Roles**
- User roles: Super Administrator, Administrator, Coach, Assistant Coach, Parent/Guardian,
  Volunteer (optional)
- Each role has customizable permissions

### Teams, Groups, and Administration

**Administrator Player Assignment**
- New player registrations appear in an Unassigned Players list
- Administrator assigns players to teams
- Move players between teams
- Remove players from teams
- Assign players to multiple groups
- Prospect/Waitlist/Inactive status
- Tournament-only roster assignments
- Search and filter players

**Team Management**
- Create teams
- Edit teams
- Archive teams
- Assign coaches
- View team rosters
- Team-specific dashboard
- Team documents
- Team announcements

**Custom Groups**
- Ability to create unlimited custom groups, such as: Coaches, Prospects, Tournament teams,
  Pitchers, Catchers, Volunteers, Board Members, Fundraising groups, or any custom group
  needed
- Players may belong to multiple groups simultaneously

**Administrator Dashboard**
- Central control panel including player management, team management, coach management,
  parent management, event management, messaging, payments, documents, reports, and
  organization announcements

### Events, Calendars, and Attendance

**Event Management**
- Ability to create: Practices, Games, Tournaments, Meetings, Clinics, Fundraisers, Camps,
  Organization events
- Each event includes: Title, Description, Date, Time, Arrival time, Location, Google Maps
  link, Notes, Attachments, RSVP requirement, Uniform requirements
- Send events to: Individual players, Individual teams, Multiple teams, Custom groups,
  Coaches, Entire organization

**Calendar**
- Organization calendar
- Team calendars
- Parent calendar
- Coach calendar
- Monthly/Weekly views
- Sync with Google Calendar
- Sync with Apple Calendar

**Attendance**
- Parents can respond: Attending, Not Attending, Late, Unsure
- Coaches/Admins can view attendance, export attendance, and track attendance history

**Parent Dashboard**
- Displays: Team assignment, Upcoming events, Calendar, Announcements, Messages,
  Outstanding payments, Required documents, Attendance requests, Player information,
  Organization news
- Parents see only information relevant to their assigned players

**Coach Dashboard**
- Team roster, Attendance, Practice schedule, Team calendar, Player contact information,
  Player evaluations, Team announcements, Event management (permission-based)

### Communication and Documents

**Announcements**
- Create announcements for: Entire organization, Individual teams, Multiple teams, Custom
  groups, Individual families
- Notification methods: Dashboard, Email, Text message
- (Push notifications are excluded — see the Future Enhancements note below)

**Messaging**
- Direct parent messaging, Coach messaging, Team messaging, Group messaging,
  Organization-wide messaging, Message history

**Internal Messaging / Email System**
- Built-in Bomb Squad inbox for every registered account
- Send messages without exposing personal email addresses
- Admin can message: entire organization, individual teams, multiple teams, custom groups,
  coaches only, individual parents/guardians, individual players/families
- Coaches can message their assigned teams based on permissions
- Parents can reply directly through their dashboard
- Group conversations or announcement-only messages
- Subject line and full message body
- File/photo/PDF attachments
- Message history retained within each account
- Read/unread status
- Admin can see delivery/read status
- Searchable inbox and sent messages
- Archive messages
- Important/pinned messages
- Automatic messages for registrations, payments, roster assignments, schedule changes, etc.
- Email notification to the user's regular email when a new internal message is received
- Optional SMS notification for urgent messages
- Ability for admin to disable replies on announcement-type messages
- Permission controls determining who can initiate messages
- Messages tied to teams/groups so recipients automatically update based on roster
  assignments

**Document Center**
- Store: Waivers, Parent Handbook, Organization Policies, Medical Forms, Player Agreements,
  Coach Documents, Tournament Information
- Support: PDF viewing, File downloads, Electronic signatures

### Payments, Registration, and Community

**Payments**
- Stripe integration for: Registration fees, Monthly dues, Tournament fees, Uniform
  payments, Merchandise, Donations
- Features: Payment history, Outstanding balances, Automatic receipts, Auto-pay option

**Registration**
- Online registration forms
- Tryout registration
- Waitlist
- Registration approval workflow
- Required document completion
- Payment verification

**Online Store**
- Team apparel, Hats, Jerseys, Bat bags, Merchandise, Gift cards

**Sponsors**
- Sponsor showcase, Sponsor logos, Sponsor links, Sponsor recognition page

**Media**
- Photo galleries, Video galleries, Team albums

**Reports**
- Generate reports for: Player roster, Attendance, Payments, Team lists, Registration
  status, Outstanding balances

### Mobile Optimization (applies to every screen)

Every screen is delivered fully responsive and mobile-friendly, including one-click maps,
quick RSVP, mobile payments, and mobile messaging.

### Final Testing & Polish

Final testing and polish of the completed Website, including a full mobile-optimization
pass.

### Future Enhancements (excluded)

The items listed under "Future Enhancements" in the requirements document — bunker cage
reservations, private lesson scheduling, equipment checkout, volunteer scheduling,
fundraising tracker, player development tracking, recruiting database, mobile app, QR code
check-in, digital player evaluations, live score integration, and weather alerts — as well
as push notifications, are expressly outside the scope of this Agreement and, if desired,
will be handled as Change Orders under Section 7.
