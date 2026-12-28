# 0006. Activity history: one entry per change, saved with the change

**Date**: 2026-12-27
**Status**: Accepted

## Summary

Every change on a ticket (creation, status, agent, edits) now leaves an entry that says who did it, when, and the old and new values. The entry is saved in the same transaction as the change (all or nothing), so a ticket never changes without its history. Staff read it in a new "Activité" tab on the ticket page, newest first, 10 per page. Entries can only be read: no route adds, edits or deletes one.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As an agent opening a ticket, I want to see who changed what and when, so that I understand how it got here without asking around.
- As the admin, I want to see the old and new values of a change, so that I can check what the customer first reported or why a deadline moved.
- As any staff member, I want a link straight to a ticket's history, so that I can show it to a colleague.

**Acceptance criteria**:
- **AC-1**: Data model. The database has a `ticket_activities` table exactly as in *Data model sketch*. The database itself refuses: an entry without an author or a ticket, a `created` entry with changes, any other entry without changes, and deleting a user who is the author of an entry. Deleting a ticket deletes its entries.
- **AC-2**: Existing tickets. The migration runs on a database that already has tickets, without a reset, and gives each of them one `created` entry with the ticket's creator and creation date. No other past change is invented.
- **AC-3**: One entry per action. A successful ticket creation, edit, status change or assignment writes exactly one entry, whose author is the signed in user. One save that changes several fields writes one entry listing them all. Comments write no entry.
- **AC-4**: Old and new values. An entry lists each changed field with its old and new value, for the title, description, priority, status, deadline, agent and requester. Automatic effects are in the same entry: the new deadline with a priority change, and the return to "Ouvert" when the agent is removed from a ticket "En cours".
- **AC-5**: Names are kept. The old and new agent and requester are stored with their id and their name at that moment. The entry still shows that name after the customer is renamed or deleted.
- **AC-6**: All or nothing. The change and its entry are saved in one transaction. If the entry cannot be written, the ticket stays unchanged and the API answers 500. A refused change (400, 403, 404, 409) writes no entry.
- **AC-7**: Nothing changed. An edit that sends the current values, or an assignment to the current agent, answers 200 with the ticket, writes no entry and leaves `updatedAt` as it was. The permission and state rules still apply first.
- **AC-8**: Read route. `GET /api/tickets/:id/activity` returns the entries newest first, by pages (`page` default 1, `pageSize` 1 to 100, default 10), to any signed in staff member. An unknown ticket answers 404 `NOT_FOUND` "Ticket introuvable.". No route creates, edits or deletes an entry.
- **AC-9**: Tabs. The ticket page shows two tabs in place of the comments card: "Commentaires (n)", open by default, and "Activité". The history is requested only once its tab is open. Text typed in the comment field is still there after switching to "Activité" and back.
- **AC-10**: URL. The open tab and the page live in the URL (`?tab=activity&page=2`): the link opens the history directly, and a reload keeps the place. An unknown `tab` value opens "Commentaires".
- **AC-11**: Timeline. Each entry shows the author's name and role, the date and time, a French sentence, then one line per changed field with its French label and "old → new", as in *Texts on screen*. A description change shows "Description modifiée" with a "Voir" control that unfolds the text before and after.
- **AC-12**: Fresh and honest states. After an edit, a status change or an assignment, an open "Activité" tab shows the new entry without a reload. Loading shows a waiting message. A failed load shows a message and "Réessayer" inside the tab, and the rest of the page keeps working. A page past the end shows "Aucune activité sur cette page." with a "Voir la première page" button.
- **AC-13**: Demo data. After `npm run db:seed`, each of the 10 tickets has a history that starts with its creation and ends in its current state. The set includes a title or description edit, a priority change with its deadline, an agent change and a reopening, and one ticket has more than 10 entries, so page 2 exists.
- **AC-14**: Contract. The OpenAPI document describes the new route and the `Activity` schema, and the client `src/types.ts` mirrors it.

## Decision

**Chosen option**: Option 1: One table of entries with a JSON list of changes, written by the ticket service

Add a `ticket_activities` table whose `changes` column holds the old and new values. The ticket service writes the entry inside the same transaction as the ticket change; a new `activity` module reads it; the ticket page shows it in an "Activité" tab.

**Implementation skills**: `prisma-cli` (`prisma/skills`, `.claude/skills/prisma-cli/`) · `prisma-client-api` (`prisma/skills`, `.claude/skills/prisma-client-api/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`) · `vitest-unit-testing` (`perdolique/workflow`, `.claude/skills/vitest-unit-testing/`) · `msw` (`anivar/msw-skill`, `.claude/skills/msw/`)

## Feature design

**Data model sketch** (the target; one migration):

| Column of `ticket_activities` | Type | Rules |
|---|---|---|
| `id` | uuid v7, PK | |
| `ticket_id` | uuid, FK → `tickets.id` | required, `ON DELETE CASCADE` |
| `author_id` | uuid, FK → `users.id` | required, `ON DELETE RESTRICT` |
| `type` | enum `activity_type`: `created`, `updated`, `status_changed`, `assigned` | required |
| `changes` | jsonb | required, a list, empty only for `created` |
| `created_at` | timestamptz(3) | required, default now |

- Relationships: ticket 1 to N entries; user 1 to N entries (as author).
- Indexes: `(ticket_id, created_at)` and `(author_id)`, the same pair as `ticket_comments`.
- Prisma: model `TicketActivity` (`@@map("ticket_activities")`), enum `ActivityType`, `changes Json`.
- Hand written SQL in the migration (created with `--create-only`):
  - `ticket_activities_changes_chk`: `jsonb_typeof(changes) = 'array' AND (type = 'created') = (changes = '[]'::jsonb)`.
  - The first entry of existing tickets: `INSERT INTO ticket_activities (id, ticket_id, author_id, type, changes, created_at) SELECT gen_random_uuid(), id, created_by, 'created', '[]'::jsonb, created_at FROM tickets;`

**Shape of `changes`** (a list of `{ field, from, to }`, one per field that really changed):

| `field` | `from` and `to` |
|---|---|
| `title`, `description` | the text |
| `priority`, `status` | the enum value (`medium`, `in_progress`) |
| `dueAt` | ISO date string |
| `assignedTo` | `{ id, name }` or `null` |
| `requester` | `{ id, name }` |

Order inside an entry: `title`, `description`, `requester`, `priority`, `dueAt` for an edit; `assignedTo`, `status` for an assignment.

**State transitions**: none. An entry never changes once written. The ticket lifecycle is unchanged.

**API surface**:

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/tickets/:id/activity` | GET | `id` (uuid), `page` (default 1), `pageSize` (1 to 100, default 10) | `{ data: Activity[], meta }`, sorted by `createdAt` then `id`, both descending | staff | 400, 401, 404 `NOT_FOUND` |

- `Activity` = `{ id, type, changes, createdAt, author: { id, name, role } }`; `meta` = `{ page, pageSize, total, totalPages }`, as on the ticket list.
- The existing ticket routes keep their inputs and outputs. No new error code.

**Server design**:
- New module `src/modules/activity/` with the usual files, mounted by `ticketsRouter` at `/:id/activity` like comments. It also owns the `ActivityChange` type (a union on `field`) and the function that writes an entry through a transaction client.
- `guardedWrite` runs in one `prisma.$transaction(async (tx) => …)`: read the state, check the rules, write the ticket, write the entry. Its logic stays (zero rows updated means check again, then 409 `TICKET_MODIFIED`). Every query inside uses `tx`, never `prisma`.
- `ticketStateSelect` also reads `title`, `description`, `dueAt`, and the `id` and `name` of the agent and requester: these are the old values.
- Two WHERE clauses become stricter, so that the logged old status and old agent are always the real ones: `changeStatus` matches `status: ticket.status` (it matched any allowed source status), and `assignTicket` also matches `assignedToId: ticket.assignedToId`. Two such changes at the same instant now give one 200 and one refusal.
- `updateTicket` reads the new requester's name when the requester changes; none found is 400 `INVALID_REQUESTER`. The `P2003` mapping stays for a customer deleted a moment later.
- `assignTicket` receives the current user (it does not today) and gets the new agent's name from `checkAssignee`.
- When the list of changes is empty, neither the ticket nor an entry is written.
- `createTicket` writes the `created` entry as a nested create in the same `ticket.create`, with the ticket's `createdAt`. A nested create is already one transaction.
- `deleteTicket` writes no entry: the history goes with the ticket.

**Client surface**:
- `TicketPage` reads `tab` and `page` through `useListParams`, whose `updateParams` already drops `page` when the tab changes. It pushes a browser history entry per tab, like the status tabs of the Tickets page.
- The tabs reuse the `.tab` style with `role="tablist"`, `tab` and `tabpanel`. The tab label replaces the card title of `CommentsPanel`. The comments panel stays mounted and is only hidden, so a typed comment is not lost; the activity panel is mounted when its tab opens, with `key={ticket.id}` so that one ticket's entries never flash on another.
- New `ActivityPanel` component. `Pagination` gains the unit `activité`.
- `ticketsApi.activity(id, { page, pageSize })`, `useTicketActivity`, and `ticketKeys.activities(id)` as the prefix of `ticketKeys.activity(id, params)`. `useTicketChanged` also invalidates `ticketKeys.activities(ticket.id)`.
- "Voir" is a native `<details>` element. Texts keep their line breaks. No word by word comparison.
- Requester names are plain text, not links, since that customer may no longer exist.

**Texts on screen**:

| Entry | Sentence |
|---|---|
| `created` | a créé le ticket |
| `updated` | a modifié le ticket |
| `status_changed`, open → in_progress | a passé le ticket en cours |
| `status_changed`, resolved → in_progress | a rouvert le ticket |
| `status_changed`, to resolved | a marqué le ticket résolu |
| `status_changed`, to closed | a fermé le ticket |
| `assigned`, to an agent | a assigné le ticket |
| `assigned`, to nobody | a retiré l’agent |

Field labels: Titre, Description, Demandeur, Priorité, Échéance, Agent, Statut. No agent reads "Non assigné". Loading: "Chargement de l’activité…". Failure: "L’activité n’a pas pu s’afficher.".

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Any entry | author | `currentUser(req)` |
| Any entry | date | `created_at`, database default (for `created`: the ticket's `createdAt`) |
| Any entry | type | the service function that ran |
| Edit | old values | ticket state read in the same transaction |
| Edit | new title, description, priority | request body |
| Edit | new requester name | `customers.name`, read in the transaction |
| Edit | new deadline | `computeDueAt(createdAt, sla_policies hours)`, only while the ticket is active, as today |
| Status change | old and new status | ticket state, request body |
| Assignment | old agent, new agent | ticket state; `users.name` read by `checkAssignee` |
| Assignment | status back to open | derived: agent removed while `in_progress` |
| Timeline | author name and role | `users` joined on `author_id` (current name, as for comments) |
| Timeline | sentence | derived from `type` and the `status` or `assignedTo` change |
| Timeline | labels | `STATUS_LABELS` and `PRIORITY_LABELS` in `format.ts`, plus new field labels |
| Timeline | dates | `formatDateTime`, in the browser's time zone |
| Pagination | total, pages | `meta` of the response |
| Tab label | comment count | the comments query already on the page |

**Key invariants**:
- A ticket change and its entry are both saved, or neither is (transaction).
- Every ticket has exactly one `created` entry (nested create, migration for old tickets).
- An entry other than `created` has at least one change (CHECK), and each listed change has a different old and new value (service).
- Entries are only ever inserted, and disappear only with their ticket.

**Security model**:
- Read: every signed in staff member, admin or agent, for every ticket, like comments. Write: no route.
- The author always comes from the session, never from the request.
- Entries hold customer names and old descriptions. Deleting a customer does not erase their name from the history of tickets where the requester was changed. The demo holds fictional data only; an app with real customers would need an erasure rule.

**Configuration required**: none. No new dependency.

**Critical test scenarios**:
- Happy path: an agent moves a ticket to "En cours", then opens "Activité" and reads the sentence and "Ouvert → En cours", above the creation, verifies **AC-3**, **AC-4**, **AC-9**, **AC-11**.
- One save, several fields: a new title and priority give one entry with the title, the priority and the deadline, verifies **AC-3**, **AC-4**.
- Side effect: removing the agent of a ticket "En cours" gives one entry with the agent and the status, verifies **AC-4**.
- All or nothing: when writing the entry fails, the ticket is unchanged, verifies **AC-6**.
- Nothing changed: saving the same values writes no entry and keeps `updatedAt`; a non owner agent still gets 403, verifies **AC-7**.
- Kept names: after the old requester is deleted, the entry still shows their name, verifies **AC-5**.
- Race: two admins assign different agents at the same instant; one gets 200, the other 409 `TICKET_MODIFIED`, and one entry is written, verifies **AC-3**, **AC-6**.
- Permission: without a session the route answers 401; an agent can read the history of a ticket assigned to someone else, verifies **AC-8**.
- Draft: a comment being typed survives a visit to "Activité", verifies **AC-9**.

## Build plan

Tracer Bullet: the first slice carries one kind of change (status) from the database to the screen. The next ones add the other changes, then the finished screen.

**Slice 1: a status change, end to end**
1. [x] Prisma schema and migration (`npm run db:migrate -- --create-only`, then add the CHECK and the entry of existing tickets by hand); `truncate` also lists the new table, satisfies **AC-1**, **AC-2**.
2. [x] `activity` module: change types, the function that writes an entry, and the paged read route, satisfies **AC-8**.
3. [x] `guardedWrite` in a transaction; `changeStatus` writes its entry with the stricter WHERE; `createTicket` writes its `created` entry. The two tests in `tickets.race.int.test.ts` spy on `prisma.ticket`, which a transaction does not use: move them to the transaction client, satisfies **AC-3**, **AC-4**, **AC-6**.
4. [x] Client: types, API call, hook and keys; the two tabs on the ticket page; a first `ActivityPanel` with the sentence and the "old → new" line, refreshed after a change, satisfies **AC-9**, **AC-11**, **AC-12**, **AC-14**.

**Slice 2: every other change**
5. [x] `assignTicket`: current user, old and new agent, status side effect, stricter WHERE, no entry when the agent is the same, satisfies **AC-3**, **AC-4**, **AC-5**, **AC-7**.
6. [x] `updateTicket`: compare the fields, requester names, deadline, no write when nothing changed, satisfies **AC-3**, **AC-4**, **AC-5**, **AC-7**.
7. [x] `ActivityPanel`: every field label, and the folded description, satisfies **AC-11**.

**Slice 3: pages, demo data and contract**
8. [x] Tab and page in the URL, pagination, loading, failure and past the end states, satisfies **AC-10**, **AC-12**.
9. [x] Seed: a history for each of the 10 tickets, with more than 10 entries on "Export CSV des commandes vide", satisfies **AC-13**.
10. [x] OpenAPI: the route and the `Activity` schema, satisfies **AC-14**.
11. [x] Neon. **You run this yourself**: `npm run db:deploy:hosted` in `server/` applies the migration and keeps the data. Then, if you want the richer demo history, `npm run db:seed:hosted`, which **wipes and reloads the live demo**, satisfies **AC-2**, **AC-13**.

## Consequences

**Positive**:
- "Who raised this to Haute, and when?" has an answer on the ticket page.
- An overwritten title or description can be read again.
- Later features (waiting status, auto close) log into the same table; a new field needs no new column.

**Negative / tradeoffs**:
- Accepted limit: no row lock. If two people edit the same field within the same few milliseconds, one entry can show a slightly old "before" value. The ticket itself is correct. The status and the agent do not have this limit.
- The database does not check what is inside `changes`; the TypeScript types and the tests do. Counting changes by field in SQL needs JSON queries.
- Each ticket write costs one more insert, and an edited description is stored twice (at most 10,000 characters per edit).
- Two simultaneous assignments used to end with the last one winning; now one is refused with 409.
- Deleting a ticket deletes its history, so nothing records the deletion.
- New entries can shift older ones to the next page while someone is reading.

**Neutral**:
- Existing tickets show only their creation: earlier changes were never recorded.
- A staff member who changes their name appears under the new name as author, but under the old one inside past changes.

## Follow-up

- [x] `/sync`: server `AGENTS.md` (the `activity` module; every new ticket write must log an entry in the same transaction; `guardedWrite` runs on `tx`; seed counts); client `AGENTS.md` (`ActivityPanel`, `ticketKeys.activities`, tab state in the URL).
- [x] `docs/CONCEPTION.md` (table, foreign keys, indexes, and the line that lists the change history as a future idea) and `docs/DESIGN-SYSTEM.md` (the ticket page now has tabs).
- [ ] Feature 15 (Auto close): decide how an entry with no person behind it is stored and shown; `author_id` becomes optional then.
- [ ] Feature 17 (User management): deactivation must stay a soft delete, since a user with entries cannot be deleted; mark deactivated authors "désactivé" in the timeline.
