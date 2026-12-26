# 0005. Customers: a requester on every ticket, companies typed by name

**Date**: 2026-12-25
**Status**: In Progress

## Summary

Every ticket now records who asked for it: a customer (a person with a name and an email or a phone) who may belong to a company. Staff pick the requester on the ticket form with a search picker, or create the customer on the spot from a small dialog. A Clients page lists every customer, and each customer has a page with their tickets. Customers never sign in: they are records the staff keep, and the company is typed by name so nobody has to manage company screens.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As an agent taking a call, I want to find the caller in a few keystrokes or create them without leaving the ticket form, so that every ticket says who asked.
- As an agent working a ticket, I want the requester's email and phone on the ticket page, so that I can contact them without searching.
- As any staff member, I want a list of customers and a page per customer with their tickets, so that I see a customer's history at a glance.
- As the admin, I want to delete a customer created by mistake, so that duplicates do not pile up, without ever losing a ticket's requester.

**Acceptance criteria**:
- **AC-1**: Data model. The database has `companies` and `customers` tables and a `tickets.requester_id` column, exactly as in *Data model sketch*. The database itself refuses: a ticket without a requester, a customer with neither email nor phone, an email not in lowercase, two customers with the same email, two companies whose names differ only by case, and deleting a customer who has tickets or a company that still has customers.
- **AC-2**: Seed and databases. `npm run db:seed` creates 3 companies and 7 customers (among them: one with email only, one with phone only, one with no company, one with no tickets) and gives each of the 10 tickets a requester. Customer emails use a `.example` domain. After the reset steps in *Build plan*, the dev, test, e2e and Neon databases all run the new schema with this seed (test database empty).
- **AC-3**: Requester required. `POST /api/tickets` without `requesterId` answers 400 `VALIDATION_ERROR`; with an id that matches no customer it answers 400 `INVALID_REQUESTER` "Le demandeur choisi n’existe pas.". The ticket form refuses to submit without a requester and shows "Choisissez un demandeur." under the field.
- **AC-4**: Search picker. The ticket form has a required "Demandeur" field. Typing at least 1 character lists, 300 ms after the last keystroke, up to 8 customers whose name, email, phone or company contains the text (case ignored), sorted by name. Each line shows the name, then the company and the email (or the phone when there is no email). The arrow keys move the highlight, Enter picks, Escape closes the list, and the field follows the WAI‑ARIA combobox pattern (a screen reader announces the highlighted option). With no match the list shows "Aucun client trouvé". The last line is always "+ Créer « <texte> »". A picked customer shows as a chip with their company and a button to clear it.
- **AC-5**: Create from the ticket form. "+ Créer « <texte> »" opens the customer dialog with the name prefilled with the typed text. On save the customer is created, the dialog closes, and the new customer is the selected requester. Everything already typed in the ticket form is kept. Validation and server errors show inside the dialog, and cancelling the dialog leaves the ticket form unchanged.
- **AC-6**: Customer validation. The name is required, 2 to 100 characters after trimming. The email is optional, valid, at most 254 characters, and stored trimmed and in lowercase. The phone is optional, 6 to 20 characters among digits, spaces, `.`, `-` and a leading `+`, and stored as typed (trimmed). An empty email or phone is stored as no value. At least one of email or phone is required, otherwise 400 `VALIDATION_ERROR` with "Indiquez au moins un email ou un téléphone." on the `email` field. An email already used by another customer (case ignored, even when two creations race) answers 409 `CUSTOMER_EMAIL_TAKEN` "Un client utilise déjà cet email.", shown under the email field.
- **AC-7**: Company typed by name. The customer form has an optional "Entreprise" text field whose `<datalist>` suggests up to 10 existing company names containing the typed text. On save, a non empty name (trimmed, 2 to 100 characters) links the customer to the existing company with that name, case ignored, keeping the stored spelling, or creates it. An empty field means no company. When a customer edit or delete leaves their previous company with no customer, that company is deleted in the same transaction.
- **AC-8**: Change the requester. The ticket edit form shows the current requester in the picker and lets the user pick another. The rules are those of a ticket edit today: admin, creator or assignee (else 403), never on a closed ticket (409 `TICKET_CLOSED`).
- **AC-9**: Ticket list. The Tickets page has a "Demandeur" column showing the requester's name with the company below it. The existing search box also finds tickets whose requester name or requester company name contains the text, case ignored, alongside title and description.
- **AC-10**: Requester card. The ticket page shows a "Demandeur" card: the name as a link to the customer page, the company, the email as a `mailto:` link and the phone as a `tel:` link. A missing value is left out, not shown empty.
- **AC-11**: Clients list. A "Clients" entry in the sidebar opens `/customers`: a table with Nom, Entreprise, Email, Téléphone and Tickets (the customer's ticket count), sorted by name A to Z, 10 per page. The search box matches name, email, phone and company (300 ms debounce). Search and page live in the URL, like the Tickets page. A row opens the customer page. It shows "Aucun client pour l’instant." when there are none and "Aucun client ne correspond à « <texte> »." when the search finds none. "Nouveau client" opens the customer dialog, and on save the app goes to the new customer's page.
- **AC-12**: Customer page. `/customers/:id` shows the name, company, email (`mailto:`) and phone (`tel:`), then the customer's tickets, newest first, 10 per page, with the same columns and SLA badges as the Tickets page and the page number in the URL. It shows "Aucun ticket pour ce client." when there are none. An unknown id shows the not found state, like an unknown ticket.
- **AC-13**: Edit a customer. Any staff member sees "Modifier" on the customer page; it opens the customer dialog filled with the current values and saves through `PUT /api/customers/:id`, with the rules of AC-6 and AC-7. Two saves on the same customer: the last one wins.
- **AC-14**: Delete a customer. Only the admin sees "Supprimer" on the customer page; an agent calling `DELETE /api/customers/:id` gets 403. When the customer has tickets the button is disabled with "Ce client a des tickets, il ne peut pas être supprimé.", and the API answers 409 `CUSTOMER_HAS_TICKETS` "Ce client a des tickets, il ne peut pas être supprimé.", also when a ticket was created for them a moment before. Otherwise a confirmation dialog deletes the customer and the app goes back to `/customers`.
- **AC-15**: Contract. The OpenAPI document describes every new and changed route of *API surface*, the `Customer` and `Company` schemas, the `requester` object on tickets, the `requester` query parameter and the three new error codes. The client `src/types.ts` mirrors the new shapes.

## Decision

**Chosen option**: Option 1: Customer and company records, the company typed by name

Add `companies` and `customers` tables and a required `tickets.requester_id`; a new `customers` API module (plus a read only `GET /api/companies` for suggestions); a Downshift search picker with a "Créer" dialog on the ticket form; a Clients page and a customer page. Existing databases are reset and reseeded instead of migrating old tickets to a placeholder customer.

**Implementation skills**: `prisma-cli` (`prisma/skills`, `.claude/skills/prisma-cli/`) · `prisma-client-api` (`prisma/skills`, `.claude/skills/prisma-client-api/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`) · `neon-postgres` (`neondatabase/agent-skills`, `.agents/skills/neon-postgres/`) · `msw` (`anivar/msw-skill`, `.claude/skills/msw/`) · `vitest-unit-testing` (`perdolique/workflow`, `.claude/skills/vitest-unit-testing/`)

## Feature design

**Data model sketch** (the target; one migration):

| Table | Column | Type | Rules |
|---|---|---|---|
| `companies` | `id` | uuid v7, PK | |
| | `name` | `citext` (text that compares ignoring case) | required, `@unique`, CHECK not blank |
| | `created_at` | timestamptz(3) | default now |
| `customers` | `id` | uuid v7, PK | |
| | `name` | text | required, CHECK not blank, not unique |
| | `email` | text, nullable | `@unique` (several NULLs allowed), CHECK `email = lower(email)` |
| | `phone` | text, nullable | |
| | `company_id` | uuid, nullable, FK → `companies.id` | `ON DELETE RESTRICT`, indexed |
| | `created_at`, `updated_at` | timestamptz(3) | as on `tickets` |
| | *CHECK* | | `email IS NOT NULL OR phone IS NOT NULL` |
| `tickets` (changed) | `requester_id` | uuid, NOT NULL, FK → `customers.id` | `ON DELETE RESTRICT`, indexed |

- Relationships: company 1 to N customers (a customer has 0 or 1 company); customer 1 to N tickets (a ticket has exactly 1 requester).
- Prisma: models `Company` and `Customer` (`@@map("companies")`, `@@map("customers")`), `Ticket.requester` relation. `name String @unique @db.Citext`.
- Hand written SQL in the migration (created with `--create-only`): `CREATE EXTENSION IF NOT EXISTS citext;` before the tables, and the four CHECK constraints (`companies_name_not_blank_chk` on `btrim(name::text)`, `customers_name_not_blank_chk`, `customers_email_lowercase_chk`, `customers_contact_required_chk`).
- `requester_id` is added as NOT NULL with no default: the migration fails on a database that still has tickets. That is intended; see *Build plan* step 1.
- No trigram indexes on the new tables (see rationale.md).

**State transitions**: none. Customers and companies have no lifecycle; tickets keep theirs unchanged.

**API surface** (all routes behind `authenticate`; bodies and errors in the standard shape):

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/customers` | GET | `search?` (≤ 100 chars), `page` (default 1), `pageSize` (1 to 100, default 10) | `{ data: CustomerItem[], meta }`, sorted by `name`, then `id` | staff | 400 |
| `/api/customers/:id` | GET | `id` (uuid) | `CustomerItem` | staff | 400, 404 `NOT_FOUND` "Client introuvable." |
| `/api/customers` | POST | `name` (req), `email?`, `phone?`, `company?` (a name or empty) | 201 `CustomerItem` | staff | 400 `VALIDATION_ERROR`, 409 `CUSTOMER_EMAIL_TAKEN` |
| `/api/customers/:id` | PUT | same body as POST (full replace) | `CustomerItem` | staff | 400, 404, 409 `CUSTOMER_EMAIL_TAKEN` |
| `/api/customers/:id` | DELETE | `id` | 204 | `requireRole('admin')` | 403, 404, 409 `CUSTOMER_HAS_TICKETS` |
| `/api/companies` | GET | `search?` (≤ 100 chars) | `{ data: { id, name }[] }`, at most 10, sorted by name | staff | 400 |
| `/api/tickets` | POST (changed) | adds `requesterId` (uuid, req) | ticket with `requester` | staff | 400 `INVALID_REQUESTER` |
| `/api/tickets/:id` | PUT (changed) | adds `requesterId` (uuid, req) | ticket with `requester` | as today | 400 `INVALID_REQUESTER`, 403, 409 `TICKET_CLOSED` |
| `/api/tickets`, `/api/tickets/:id` | GET (changed) | list adds `requester?` (uuid); `search` also matches requester name and company | every ticket carries `requester` | staff | 400 |

- `CustomerItem` = `{ id, name, email, phone, company: { id, name } | null, ticketCount, createdAt, updatedAt }`; `ticketCount` comes from Prisma `_count.tickets`.
- `requester` on a ticket = `{ id, name, email, phone, company: { id, name } | null }`, added to `ticketSelect`, so list rows, detail and mutation responses all carry it.
- New `ErrorCode` values: `INVALID_REQUESTER` (400), `CUSTOMER_EMAIL_TAKEN` (409), `CUSTOMER_HAS_TICKETS` (409). The service maps Prisma `P2002` on `customers.email` to `CUSTOMER_EMAIL_TAKEN`, and `P2003` (FK refused) to `INVALID_REQUESTER` on a ticket write or `CUSTOMER_HAS_TICKETS` on a customer delete; everything else still reaches the 500 handler.
- Company resolution, inside the customer write transaction: trim the name; empty means `companyId = null`; else `company.upsert({ where: { name }, create: { name }, update: {} })` (the `citext` unique makes "atlas logistique" match "Atlas Logistique"). If a concurrent creation makes it fail with `P2002`, read the company again once.
- Company cleanup, same transaction, after an update that changed `company_id` or after a delete: `company.deleteMany({ where: { id: previousCompanyId, customers: { none: {} } } })`.
- Customer delete: count the customer's tickets, 409 if any, else delete; the FK backs the check against a concurrent ticket creation.

**Client surface**:
- Routes `/customers` (`CustomersPage`) and `/customers/:id` (`CustomerPage`) inside `AppLayout`; sidebar link "Clients" after "Tickets".
- `customersApi` and `companiesApi` in `src/lib/api/`; `useCustomers.ts` with a `customerKeys` factory (`all`, `lists`, `list(params)`, `detail(id)`) and `useCompanySuggestions`. After a customer create, edit or delete: set the detail cache, invalidate `customerKeys.lists()` and `ticketKeys.all` (tickets embed the requester).
- `CustomerForm` (one native `<dialog>`, React Hook Form + a Zod schema in `src/lib/schemas/`) for create and edit, used by the ticket form, the Clients page and the customer page. When opened from the ticket sheet it is rendered outside the ticket `<form>` element (a form inside a form is invalid HTML), and its submit never submits the ticket form.
- `RequesterPicker` built on Downshift `useCombobox`, styled with the design system tokens, registered in the ticket form through React Hook Form's `Controller`. Enter inside the picker picks an option and never submits the ticket form.
- `TicketsPage` gains the "Demandeur" column; `TicketPage` gains the requester card; the customer page reuses the Tickets page table with `requester=<id>`.
- `ticketRules.ts` gains `canDeleteCustomer(user, customer)` (admin and `ticketCount === 0`), mirroring the API.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Picker results | matching customers, ≤ 8 | `GET /api/customers?search=<typed>&pageSize=8` |
| Picker line | name, company, email or phone | `CustomerItem` columns |
| "Créer" dialog | prefilled name | the text typed in the picker |
| Ticket form (edit) | current requester | `ticket.requester` |
| Ticket write | `requesterId` | the picker's selected customer id |
| Company suggestions | ≤ 10 names | `GET /api/companies?search=<Entreprise field>`, 300 ms debounce |
| Customer save | `company_id` | derived from the `company` name input (upsert by `citext` name) or null |
| Clients list, customer page | ticket count | `_count.tickets` in `CustomerItem` |
| Customer page tickets | paged tickets | `GET /api/tickets?requester=<id>&page=<URL page>` |
| Delete button state | allowed or disabled with reason | `user.role` from `useMe` and `ticketCount` |
| Requester card, Demandeur column | name, company, email, phone | `ticket.requester` |
| Ticket search | requester match | `requester.name` and `requester.company.name` `contains`, `mode: 'insensitive'`, in the existing `OR` |

**Key invariants**:
- Every ticket has exactly one existing requester (NOT NULL + FK RESTRICT).
- A customer always has an email or a phone (Zod refine + CHECK).
- Emails are unique and lowercase (Zod transform + unique index + CHECK).
- Company names are unique ignoring case (`citext` unique), and no company exists without a customer after a customer write (cleanup in the same transaction).
- A customer with tickets cannot be deleted (service check + FK).

**Security model**:
- Read, create and edit customers: every authenticated staff member, admin or agent. Delete: admin only, on the route. Changing a ticket's requester follows the ticket edit rule (admin, creator or assignee; closed tickets frozen).
- Customers never authenticate; nothing new is public. CSRF and the cookie session are unchanged.
- Personal data: names, emails and phones of people outside the team. The seed is fictional (`.example` emails, fake numbers). The live demo shares its accounts with anyone holding the link, so real customer data must never be typed into it.
- Search text can appear in request log lines (query strings), as it already does for tickets.

**Configuration required**: none (no env variable, no secret). One new client dependency: `downshift`.

**Critical test scenarios**:
- Happy path: an agent types part of a name in the picker, picks the customer with the keyboard, creates the ticket; the ticket page shows the requester card and the customer page lists the ticket, verifies **AC-3**, **AC-4**, **AC-10**, **AC-12**.
- Create inline: "+ Créer « Karim »" opens the dialog prefilled, save selects Karim, the title already typed is still there, verifies **AC-5**.
- Validation: a customer with neither email nor phone is refused with the French message; the same email in another case is refused with 409 `CUSTOMER_EMAIL_TAKEN`, verifies **AC-6**, **AC-1**.
- Company: "atlas logistique" links to the existing "Atlas Logistique"; renaming the only customer of "Atlsa" to "Atlas" deletes "Atlsa", verifies **AC-7**.
- Race: two concurrent creations with the same email give one 201 and one 409; a delete racing a ticket creation for the same customer never leaves a ticket without a requester, verifies **AC-6**, **AC-14**.
- Permission: an agent gets 403 on `DELETE /api/customers/:id` and sees no "Supprimer"; the admin gets 409 `CUSTOMER_HAS_TICKETS` on a customer with tickets and the button is disabled with the reason, verifies **AC-14**.
- Requester change: a non owner agent gets 403 and a closed ticket gets 409 `TICKET_CLOSED`, verifies **AC-8**.
- Search: searching a company name on the Tickets page finds that company's tickets, verifies **AC-9**.

## Build plan

Tracer Bullet: the first slice runs the requester end to end (database, API, ticket form, ticket page), because the NOT NULL column breaks ticket creation everywhere at once. Later slices thicken it.

**Slice 1: requester end to end**
1. Prisma schema and migration (`npm run db:migrate -- --create-only`, then add the hand written SQL), satisfies **AC-1**.
2. Seed: 3 companies, 7 customers, a requester on each of the 10 tickets, satisfies **AC-2**.
3. Reset the local databases. **You run these yourself, they destroy data**: `npm run db:reset` then `npm run db:seed` in `server/` (dev); `dropdb helpdeskpro_test` and `dropdb helpdeskpro_e2e` (the next `npm test` and `npm run test:e2e` recreate and migrate them). CI starts from empty databases and needs nothing, satisfies **AC-2**.
4. Test helpers: `truncate` also empties `customers` and `companies`; a `createCustomer` factory; `createTicket` creates a customer when none is given; fix the existing server, client and e2e tests that create tickets, satisfies **AC-1**, **AC-3**.
5. `customers` module: `POST /api/customers` and `GET /api/customers` (search, paging) with the name, email and phone rules, satisfies **AC-4**, **AC-6**.
6. Tickets: `requesterId` required on create and update with `INVALID_REQUESTER`, `requester` in `ticketSelect`, satisfies **AC-3**, **AC-8**.
7. Client: types, `customersApi`, `customerKeys`, `npm install downshift`, `RequesterPicker`, `CustomerForm` dialog (name, email, phone), wired into the ticket sheet for create and edit, satisfies **AC-3**, **AC-4**, **AC-5**, **AC-8**.
8. Requester card on the ticket page, satisfies **AC-10**.

**Slice 2: customer rules and companies**
9. Email uniqueness mapping (`P2002` → `CUSTOMER_EMAIL_TAKEN`) shown under the email field, satisfies **AC-6**.
10. Company: upsert by name in the customer write, `GET /api/companies`, the "Entreprise" field with its `<datalist>`, satisfies **AC-7**.

**Slice 3: Clients list and customer page**
11. `GET /api/customers/:id`, `PUT`, `DELETE` (admin, `CUSTOMER_HAS_TICKETS`, company cleanup in both), and the `requester` filter on `GET /api/tickets`, satisfies **AC-7**, **AC-12**, **AC-13**, **AC-14**.
12. `CustomersPage` with the sidebar link, URL search and page, empty states, "Nouveau client", satisfies **AC-11**.
13. `CustomerPage`: details, paged tickets, "Modifier", "Supprimer" with `canDeleteCustomer` and its confirmation dialog, not found state, satisfies **AC-12**, **AC-13**, **AC-14**.

**Slice 4: ticket list and contract**
14. "Demandeur" column and the search across requester name and company, satisfies **AC-9**.
15. OpenAPI: new routes, schemas, `requester`, `requesterId`, the `requester` query parameter, the three error codes, satisfies **AC-15**.
16. Neon. **You run this yourself, it wipes the live demo**: `node --env-file=.env.hosted node_modules/prisma/build/index.js migrate reset --force` in `server/`, then `npm run db:seed:hosted`. Then log in on the API run with `npm run dev:hosted` and open a seeded ticket to check its requester, satisfies **AC-2**.

## Consequences

**Positive**:
- Every ticket answers "who asked", and a customer's history is one click away.
- Companies stay clean (one record per company, ignoring case) at almost the cost of a text field: no company screens.
- The picker is accessible and keyboard friendly without writing the hard part.

**Negative / tradeoffs**:
- The migration cannot run on a database that has tickets: every existing database is reset once, the Neon demo data included. Any database holding real data in the future would need a placeholder backfill instead.
- One new client dependency (`downshift`) and one new Postgres extension (`citext`, available on Neon).
- Last save wins on customer edits: a concurrent edit is silently overwritten.
- Searches scan the customers table (no trigram index): fine for hundreds of customers, to revisit past tens of thousands. The ticket search now joins customers and companies.
- The `<datalist>` popup is drawn by the browser and cannot follow the design system.
- Rare race: if a company is being deleted as empty at the moment another staff member links a customer to it, that save fails and must be retried.
- The ticket form grows a required field: existing tests and e2e journeys that create tickets must change.

**Neutral**:
- The API now stores personal data of people outside the team; the seed stays fictional.
- Feature 7 (Activity history) should log a requester change like any other ticket edit.

## Follow-up

- [ ] `/sync`: server `AGENTS.md` (the `customers` module, seed counts "3 companies, 7 customers", Gotchas: `citext` company names, the NOT NULL `requester_id` and the reset it required, the Prisma error code mapping in the customers service); client `AGENTS.md` (`customerKeys`, `RequesterPicker` on Downshift, `CustomerForm` rendered outside the ticket `<form>`); root `AGENTS.md` `Declined:` line gains "an Agent Skill for Downshift (one small hook)".
- [ ] Feature 7 (Activity history): include the requester change in the logged ticket edits.
- [ ] If feature 4 (Live demo) ships before this one, run step 16 against the deployed database at release time.
