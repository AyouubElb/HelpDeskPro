# Scope: HelpDeskPro

Support ticket system with SLA tracking for a support team (admin and agents). This plan takes it from a first working version to a complete helpdesk: a real customer record, a stronger SLA engine, notifications and automation, user management, all built slowly and tested.

**Build approach:** Tracer Bullet (each feature is a thin, complete slice through database, API and screen, working for real before the next one starts).
**Workflow:** Beta (after `/develop`: `/check verify`, then `/test`). The project default level of rigor. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag (e.g. `· GA`) to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| #   | Feature                          | Phase      | Status      |
| --- | -------------------------------- | ---------- | ----------- |
| A   | Login and session                | Existing   | existing    |
| B   | Dashboard                        | Existing   | existing    |
| C   | Ticket list                      | Existing   | existing    |
| D   | Ticket page                      | Existing   | existing    |
| E   | Comments                         | Existing   | existing    |
| F   | Ticket rules and SLA             | Existing   | existing    |
| G   | API documentation                | Existing   | existing    |
| 1   | Test foundation                  | Foundation | done        |
| 2   | Quality checks in CI             | Foundation | done        |
| 3   | Hosted database                  | Foundation | done        |
| 4   | Live demo                        | Foundation | done        |
| 5   | Error handling polish            | Foundation | done        |
| 6   | Customers                        | Slice 1    | done        |
| 7   | Activity history                 | Slice 1    | done        |
| 8   | Categories                       | Slice 1    | done        |
| 9   | Better home page                 | Slice 1    | done        |
| 10  | Waiting status                   | Slice 2    | planned     |
| 11  | Prise en charge target           | Slice 2    | planned     |
| 12  | Business hours and holidays      | Slice 2    | planned     |
| 13  | Notifications center             | Slice 3    | planned     |
| 14  | Deadline alerts                  | Slice 3    | planned     |
| 15  | Auto close and waiting follow up | Slice 3    | planned     |
| 16  | Live ticket updates              | Slice 3    | planned     |
| 17  | User management                  | Slice 4    | planned     |
| 18  | Small fixes                      | Slice 5    | planned     |
| 19  | UI improvement                   | Slice 5    | done        |

## Already built

Built in the first version, before this workflow. Kept for context; `/develop` and `/sync` leave them alone.

### A. Login and session · existing

Email and password login, 8 hour session in an `httpOnly` cookie, logout, login rate limit, CSRF origin check. code in `server/src/modules/auth/`, `client/src/auth/`

### B. Dashboard · existing

Totals (all, open, in progress, overdue), top 5 agents, recent tickets. code in `server/src/modules/dashboard/`, `client/src/pages/DashboardPage.tsx`

### C. Ticket list · existing

Filters by status, priority and agent, text search, server side pagination, filters kept in the URL. code in `server/src/modules/tickets/`, `client/src/pages/TicketsPage.tsx`

### D. Ticket page · existing

Detail, create and edit form, status change, assignment by the admin, delete while open. code in `server/src/modules/tickets/`, `client/src/pages/TicketPage.tsx`

### E. Comments · existing

Staff comments on a ticket. code in `server/src/modules/comments/`, `client/src/components/CommentsPanel.tsx`

### F. Ticket rules and SLA · existing

Lifecycle open, in progress, resolved, closed with reopen; closed is frozen; admin and agent permissions; deadline from priority in calendar hours; SLA state computed on read; 409 on concurrent changes. code in `server/src/modules/tickets/`, `client/src/lib/ticketRules.ts`

### G. API documentation · existing

Swagger UI at `/api/docs`, written by hand. code in `server/src/docs/openapi.ts`

## Foundations

### 1. Test foundation · done · Alpha

Decide how every test in this project is written (tools, test database, where files live, naming, what each layer checks), then cover what the app already does, so every later feature starts on a safety net and follows the same structure.
**Done when:** `npm test` runs green in `server/` and `client/`; the conventions are in a spec and in `AGENTS.md`; the current rules are covered: status transitions, SLA states, permissions, the 409 on concurrent changes, login and protected pages.
Spec: [0001](../specs/0001-test-foundation/index.md)

- [x] Design it (spec): `/architect test foundation`
- [x] Build it: `/develop test foundation`
  - [x] One green test per layer: server unit and integration tooling, client tooling with MSW, Playwright with its own API and database (AC-1, AC-2, AC-3, AC-9, AC-10, AC-11)
  - [x] Server rules: transitions, SLA, permissions, the 409 races, login and rate limit (AC-4, AC-5, AC-6, AC-7, AC-8)
  - [x] Client pages: ticket rules, login page, ticket page per role (AC-9, AC-10)
  - [x] Journeys and docs: protected redirect, an agent resolves a ticket, README "Tests" section (AC-11, AC-12)
- [x] Verify it: `/check verify test foundation`

### 2. Quality checks in CI · done

Every push runs lint, typecheck and tests automatically, so a broken change is caught before it lands.
**Done when:** lint is set up in both packages; a pull request shows a failing check when a test, a type or a lint rule breaks; the workflow passes a security review.
Spec: [0002](../specs/0002-quality-checks-ci/index.md)

- [x] Design it (spec): `/architect quality checks in CI`
- [x] Build it: `/develop quality checks in CI`
  - [x] Pipeline end to end: LF line endings, the hardened workflow running typecheck, tests, build and E2E green, Playwright failure evidence (AC-2, AC-8, AC-10, AC-11, AC-12)
  - [x] Formatting: Prettier in both packages, one reformat commit, `format:check` in CI (AC-1, AC-8)
  - [x] Lint: server on TypeScript 6.0, ESLint in both packages, existing code fixed, lint in CI, `npm run check` (AC-3, AC-4, AC-5, AC-6, AC-7, AC-8)
  - [x] Upkeep and proof: Dependabot, hardening and efficiency reviews, the throwaway red PR, README (AC-9, AC-10, AC-11, AC-12, AC-13, AC-14)
- [x] Verify it: `/check verify quality checks in CI`
- [ ] Test it: `/test quality checks in CI` (skipped: the CI jobs are the test)

### 3. Hosted database · done

Move from the PostgreSQL running on your own machine to a managed PostgreSQL in the cloud, so the live demo runs on a real database that stays up and is backed up. The provider is chosen at design time.
**Done when:** the API runs against the hosted database with the migrations and seed applied; migrations run the same way locally and on the hosted database; the connection string stays out of the repo; backups and connection limits are known.
Spec: [0003](../specs/0003-hosted-database/index.md)

- [x] Design it (spec): `/architect hosted database`
- [x] Build it: `/develop hosted database`
  - [x] Neon and migrations end to end: the Frankfurt project, `server/.env.hosted`, `db:deploy:hosted` applied and safe when the file is missing (AC-1, AC-2, AC-3, AC-6)
  - [x] Demo data and the API on Neon: `db:seed:hosted`, `dev:hosted`, login and a comment stored in Neon, wake up after idle (AC-4, AC-5, AC-6, AC-7)
  - [x] Facts and docs: measured version and `max_connections`, the README section and scripts table, local checks unchanged (AC-2, AC-6, AC-8)
- [x] Verify it: `/check verify hosted database`
- [ ] Test it: `/test hosted database` (skipped: the hosted checks need a live Neon account, nothing durable for CI)

### 4. Live demo · done

The app runs online with the demo accounts, so a visitor can open a link. Deploying early proves the whole chain works before features pile up.
**Done when:** a public URL serves the client and the API over HTTPS on the hosted database; secrets stay out of the repo; a new version reaches the demo from the main branch.
Spec: [0010](../specs/0010-live-demo/index.md)

- [x] Design it (spec): `/architect live demo`
- [x] Build it: `/develop live demo`
  - [x] The app online end to end: `vercel.json`, database pool and visitor address on the server, first deploy, login, Swagger (AC-1, AC-2, AC-4, AC-5, AC-8, AC-9, AC-11, AC-12)
  - [x] Safe releases and reset: wait for the GitHub checks, only `main`, leak check, wake up time (AC-3, AC-6, AC-7, AC-8)
  - [x] Ready to share: link card, README, repository website, local checks unchanged (AC-13, AC-14, AC-15)
- [ ] Verify it: `/check verify live demo` (skipped: checked during the build, what was left open is in `verify.md`)
- [ ] Test it: `/test live demo` (skipped: the checks need the live site, nothing durable for CI)

### 5. Error handling polish · done

Make failures traceable and honest: a reference on every server error, client messages chosen from the error code, no blank screen on a crash.
**Done when:** a 500 shows a reference ("réf. a1b2c3") that matches a server log line; a render crash shows a recovery screen.
Spec: [0004](../specs/0004-error-handling-polish/index.md)

- [x] Design it (spec): `/architect error handling polish`
- [x] Build it: `/develop error handling polish`
  - [x] Reference end to end: request id header, log prefix and 500 `requestId` on the server, "(réf. …)" in every toast and inline error (AC-1, AC-2, AC-3, AC-4)
  - [x] Reason in the page error box: `BrokenState` shows the real cause (AC-8)
  - [x] Crash screens: `react-error-boundary` around the page area and around the app (AC-9, AC-10)
  - [x] Contract docs: OpenAPI `requestId` and `X-Request-Id` header (AC-11)
- [x] Verify it: `/check verify error handling polish`
- [x] Test it: `/test error handling polish`

## Slice 1: Core helpdesk

### 6. Customers · done

Record who asked: customers and their companies, a requester on every ticket, and a customer page with their ticket history. Agents still handle all contact; customers never sign in.
**Done when:** a ticket cannot be created without a requester; staff find or create the customer from the ticket form; a customer page lists all their tickets; the seed and the existing tickets have customers.
Spec: [0005](../specs/0005-customers/index.md)

- [x] Design it (spec): `/architect customers`
- [x] Build it: `/develop customers`
  - [x] Requester end to end: schema, seed and database resets, create and list customers, `requesterId` on tickets, Downshift picker with the "Créer" dialog, requester card (AC-1, AC-2, AC-3, AC-4, AC-5, AC-8, AC-10)
  - [x] Customer rules and companies: email uniqueness, company typed by name with its suggestions (AC-6, AC-7)
  - [x] Clients list and customer page: read, edit, admin delete, the customer's paged tickets (AC-11, AC-12, AC-13, AC-14)
  - [x] Ticket list and contract: "Demandeur" column, requester search, OpenAPI, Neon reset (AC-2, AC-9, AC-15)
- [x] Verify it: `/check verify customers`
- [x] Test it: `/test customers`

### 7. Activity history · done

Every change on a ticket (creation, status, assignment, priority, edits) is logged with who and when, and shown in an "Activité" tab to all staff. Built early so the later features log into it from day one.
**Done when:** each change writes one entry together with the change itself; the ticket page shows the timeline in order; entries keep their author after that user is deactivated.
Spec: [0006](../specs/0006-activity-history/index.md) · code in `server/src/modules/activity/`, `client/src/components/ActivityPanel.tsx`

- [x] Design it (spec): `/architect activity history`
- [x] Build it: `/develop activity history`
  - [x] A status change end to end: table and first entry of existing tickets, one transaction, read route, "Activité" tab (AC-1, AC-2, AC-3, AC-4, AC-6, AC-8, AC-9, AC-11, AC-12, AC-14)
  - [x] Every other change: assignment and edits, kept names, nothing written when nothing changed, folded description (AC-3, AC-4, AC-5, AC-7, AC-11)
  - [x] Pages, demo data and contract: tab and page in the URL, load and failure states, seeded history, OpenAPI, Neon (AC-2, AC-10, AC-12, AC-13, AC-14)
- [x] Verify it: `/check verify activity history`
- [x] Test it: `/test activity history`

### 8. Categories · done

Classify tickets (Matériel, Logiciel, Réseau, Compte et accès, Facturation, Autre) to filter the list and feed future reports.
**Done when:** every ticket has a category; the list filters by it and the URL keeps the filter.
Spec: [0007](../specs/0007-categories/index.md) · code in `server/src/modules/tickets/`, `client/src/lib/format.ts`, `client/src/components/TicketSheet.tsx`, `client/src/pages/TicketsPage.tsx`

- [x] Design it (spec): `/architect categories`
- [x] Build it: `/develop categories`
  - [x] A ticket gets its category end to end: migration with the title guess, seed, create form, ticket page, table column (AC-1, AC-2, AC-3, AC-4, AC-7, AC-8, AC-11)
  - [x] Correct it and remember it: edit form, history entry (AC-4, AC-5, AC-6)
  - [x] Filter and contract: category filter in the URL, OpenAPI, Neon (AC-2, AC-9, AC-10, AC-12)
- [ ] Verify it: `/check verify categories` (skipped: checked during the build, see `verify.md`)
- [x] Test it: `/test categories`

### 9. Better home page · done

Turn "Tableau de bord" into a page that says what to do now: number tiles, the most urgent tickets first (an agent's own, the whole team's for the admin), the workload per agent for the admin, and a chart of tickets created and resolved.
Replaces "Quick views" (one click lists on the Tickets page), dropped: the system is too small to need them.
**Done when:** an agent sees the numbers and urgent tickets of their own work, the admin those of the whole team; only the admin sees the workload; the chart matches the tickets in the database.
Spec: [0008](../specs/0008-better-home-page/index.md)

- [x] Design it (spec): `/architect better home page`
- [x] Build it: `/develop better home page`
  - [x] What to do now: stats by role, tiles, "À traiter en priorité" (AC-1, AC-2, AC-3, AC-5, AC-11, AC-13)
  - [x] The admin's team: "Non assignés" and "Charge par agent", never sent to agents (AC-1, AC-4, AC-5)
  - [x] The chart: created, resolved on time and late, 7 or 30 days, OpenAPI (AC-6, AC-7, AC-8, AC-9, AC-10, AC-11, AC-12, AC-14)
- [ ] Verify it: `/check verify better home page` (skipped: checked during the build, see `verify.md`)
- [x] Test it: `/test better home page`

## Slice 2: SLA engine

Features 10 to 12 all change how a deadline is computed: design them together as one SLA model, then build them one by one.

### 10. Waiting status · needs a decision

An "En attente" status for when the agent waits on the customer or a supplier. The SLA clock pauses, and the agent sets a follow up date so a ticket cannot wait forever.
**Done when:** entering the status pauses the deadline and leaving it pushes the deadline back by the paused time; a follow up date is required; the history shows each pause.

- [ ] Design it (spec): `/architect waiting status`

### 11. Prise en charge target · needs a decision

A second SLA target per priority: how fast an agent takes the ticket in hand (moves it to En cours), on top of the resolution target.
**Done when:** each ticket shows both deadlines and both SLA states; a ticket not taken in hand in time is flagged even while its resolution deadline is still far.

- [ ] Design it (spec): `/architect prise en charge target`

### 12. Business hours and holidays · needs a decision

Deadlines count working hours only, from a calendar the admin manages: working days, opening hours and Moroccan holidays, the religious ones adjusted by the admin once announced.
**Done when:** with 9:00 to 18:00 hours, a haute ticket created Friday 17:00 is due Monday 12:00; the admin edits hours and holidays in a settings page; waiting pauses also count working hours only.

- [ ] Design it (spec): `/architect business hours and holidays`

## Slice 3: Notifications and automation

### 13. Notifications center · needs a decision

A bell in the header with an unread count and a list; new notifications appear live, without a reload. In the app only, no email yet.
**Done when:** a notification reaches its recipient live; it can be marked read; it survives a reload; each user sees only their own.

- [ ] Design it (spec): `/architect notifications center`

### 14. Deadline alerts · needs a decision

A background job watches deadlines and notifies: the assigned agent before a deadline, the agent and the admin at a breach, the admin when an urgent ticket stays unassigned. Details to discuss at design time.
**Done when:** each alert fires once, at the right time, even when nobody has the app open.

- [ ] Design it (spec): `/architect deadline alerts`

### 15. Auto close and waiting follow up · needs a decision

The same job closes resolved tickets after N days, reminds the agent on a waiting ticket's follow up date, and resolves it after N days without an answer from the customer. Details to discuss at design time.
**Done when:** each rule acts once and logs an activity entry; a ticket resolved automatically can still be reopened.

- [ ] Design it (spec): `/architect auto close and waiting follow up`

### 16. Live ticket updates · needs a decision

Changes made by colleagues appear on open lists, ticket pages and the dashboard without a reload, over the same live channel as notifications.
**Done when:** a status change by one user shows on another user's open screen within seconds.

- [ ] Design it (spec): `/architect live ticket updates`

## Slice 4: Administration

### 17. User management · needs a decision · GA

An admin area to create, edit and deactivate users. Deactivation is a soft delete: the user keeps all their history, is logged out at once, and can no longer be assigned. Details to discuss at design time.
**Done when:** only the admin reaches the area; a deactivated user's session stops working on its next request; their tickets and comments still show them, marked "désactivé".

- [ ] Design it (spec): `/architect user management`

## Slice 5: Polish

### 18. Small fixes

The form and list items listed in `docs/IMPROVEMENTS.md`: save only when something changed, warn before losing edits, character counters, shorter pagination, out of range page, search without extra history entries, explicit dashboard sort.
**Done when:** every item under Forms, UI and Small points in `docs/IMPROVEMENTS.md` is fixed or consciously dropped.

- [ ] Build it: `/develop small fixes`

### 19. UI improvement · done

Improve the look and feel once the new screens exist. Polish or a new direction is decided at design time; if it becomes a new look, move it before Slice 1 so new screens are built once.
**Done when:** the agreed changes are recorded in `docs/DESIGN-SYSTEM.md` and applied to every screen.
Spec: [0009](../specs/0009-ui-improvement/index.md)

- [x] Design it (spec): `/architect UI improvement`
- [x] Build it: `/develop UI improvement`
  - [x] Blue ink and index cards: color tokens, `Panel`, menu icons, initials (AC-1, AC-2, AC-3, AC-20)
  - [x] Tables and pagination: two line rows, time left or late, clickable rows, page too high (AC-4, AC-5, AC-6, AC-7, AC-8, AC-9, AC-10)
  - [x] Phone: bottom menu, rows as entries, status first on the ticket page (AC-9, AC-11, AC-12, AC-13, AC-14)
  - [x] Login: the open register and the two demo buttons (AC-15, AC-16, AC-17, AC-18)
  - [x] Form warning, design document and README screenshots (AC-19, AC-21)
- [ ] Verify it: `/check verify UI improvement` (skipped: checked during the build, see `verify.md`)
- [ ] Test it: `/test UI improvement` (skipped: the main behaviors were tested during the build, the rest is listed in `verify.md`)

## Deferred

Out of scope for the current build pass, kept so the plan stays honest.

- **Customer portal**: customers sign in, file and follow their tickets; public replies vs internal notes. Not needed while agents handle all customer contact · needs a decision
- **Email notifications**: once a sending domain exists · needs a decision
- **Attachments**: files and screenshots on tickets and comments · needs a decision
- **Reports**: SLA compliance rate, average resolution time by agent and category, over time · needs a decision
- **Kanban board**: tickets as columns by status, a candidate for the UI improvement · needs a decision
- **Session expiry warning**: warn or extend before the 8 hour session ends · needs a decision
- **Shared rules package**: one source for rules and types used by both client and server · needs a decision
- **Structured logs and crash tracking**: JSON logs (`pino-http`) and browser crash reports (Sentry), once the live demo has a log viewer · from spec 0004 · needs a decision
- **Data fetching upgrades**: retries, request cancellation, optimistic comments · needs a decision
- **Admin audit log**: one global log of every action, for the admin · needs a decision
- **Back to TypeScript 7**: move both packages to TypeScript 7 once typescript-eslint supports it as a stable peer (from spec 0002)
- **Branch protection**: require the `server`, `client` and `e2e` checks on `main` if work moves to pull requests (from spec 0002)
- **Least privilege database role**: the API connects to Neon with a role that only reads and writes rows, migrations keep the owner role; worth it once the hosted data cannot be rebuilt from the seed (from spec 0003)

## Legend

**The decision box.** Every feature carries exactly one, the sub-task whose label ends with `(spec)`. Its wording varies (`Design it (spec)` normally), so skills locate it by that `(spec)` suffix, never by an exact label. Every other box is an execution box and `/architect` never ticks one.

**Feature lifecycle**: the scope updates as a feature moves; each row is what it shows and who sets it:

| State                        | Set by                                                                                 | The feature shows                                                                                                                                                                                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `planned` · needs a decision | `/scope`                                                                               | one box: `Design it (spec): /architect <feature>`                                                                                                                                                                                            |
| `in-progress` (designed)     | **`/architect` at spec capture**                                                       | `Design it` ticked; spec linked; `Build it: /develop <feature>` + **2 to 5 milestones**; the tier's closing boxes (`Verify it` Alpha+, `Test it` Beta+, `Review it` + `Document it` GA); any surfaced follow-up enrolled                     |
| `in-progress` (building)     | `/develop`                                                                             | milestone sub-boxes tick one by one; code pointer filled                                                                                                                                                                                     |
| `in-progress` (verified)     | `/check verify`                                                                        | `Build it` + milestones ticked; `Verify it` ticked                                                                                                                                                                                           |
| `done`                       | **you, when you decide it is** (any skill sets it when you say so); `/sync` reconciles | boxes you ran ticked, skipped ones marked skipped; the tier's last stage (`Prototype` → after `/develop`; `Alpha` → after `/check verify`; `Beta`/`GA` → after `/test`) is the suggested point to call it done; `/sync` captures conventions |

- **Next step** = the first unticked box (always a command or a tracked milestone).
- **needs a decision** = run `/architect` first; otherwise straight to `/develop`. The tag drops once the spec is captured.
- **Atomic build tasks live in the spec's `## Build plan`, not here**: the scope carries only the milestone rollup.
- **Status** `planned` → `in-progress` → `done`, plus `existing` (pre-workflow) and `dropped` (de-scoped, kept for history).
- **Approach tag** beside a heading (e.g. `· Facade`) overrides the project default for that feature; no tag = inherits it.
- **Workflow tier tag** beside a heading (e.g. `· GA`, `· Prototype`) sets that one feature's rigor above or below the project default; no tag inherits the default. It decides the feature's check boxes and each skill's next suggestion.
- **Workflow** (header line) is the project default, what runs after `/develop`: **Prototype** = nothing (trust develop's own build time self check); **Alpha** = `/check verify`; **Beta** = `/check verify` then `/test`; **GA** = adds a fresh model `/check review` then `/document`. A feature built on an unratified decision (an `Assumed` spec) stays flagged, but that never blocks `done`.
- **Pointer line** (`spec <n> · code in <path>`): the spec link added by `/architect`, the code path by `/develop`.
