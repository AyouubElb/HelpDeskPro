# 0007. Categories: one kind of problem per ticket, from a fixed list

**Date**: 2026-12-28
**Status**: In Progress

## Summary

Every ticket now says what kind of problem it is: Matériel, Logiciel, Réseau, Compte et accès, Facturation or Autre. Staff must choose one when they create a ticket, and can correct it later like any other field. The ticket list shows the category and filters by it. The list of categories is fixed in the database (an enum, a type that accepts only the listed values), so adding one takes a migration, not a settings page.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As an agent, I want to filter the list by category, so that I can work on the network problems together.
- As a staff member logging a request, I want to say what kind of problem it is, so that the right colleague recognises it at a glance.
- As the admin, I want every ticket to have a category somebody chose, so that later reports by category can be trusted.

**Acceptance criteria**:
- **AC-1**: Data model. Each ticket has exactly one category among the six of *Data model sketch*. The column has no default, and the database itself refuses a ticket without a category or with an unknown one.
- **AC-2**: Existing tickets. The migration runs on a database that already has tickets, without a reset. It guesses each category from the title with the rules of *Guess rules*, and uses `other` when no rule matches. It writes no history entry and leaves `updated_at` as it was.
- **AC-3**: Create. The "Nouveau ticket" form has a "Catégorie" dropdown that starts on "Choisir une catégorie". Saving without a choice shows "Choisissez une catégorie." under the field and sends nothing.
- **AC-4**: API rule. `POST /api/tickets` and `PUT /api/tickets/:id` without a category, or with an unknown one, answer 400 `VALIDATION_ERROR` with "Choisissez une catégorie." on the `category` field.
- **AC-5**: Edit. The "Modifier le ticket" form shows the current category and can change it, under the same rule as the other fields: the admin, the creator or the assigned agent, until the ticket is closed.
- **AC-6**: History. A category change is listed in the entry of that save with its old and new value, shown in "Activité" as "Catégorie", then for example "Logiciel → Réseau". Saving the same category writes nothing.
- **AC-7**: Ticket page. The line under the title starts with the category: "Matériel · Créé par Sara le …".
- **AC-8**: Table. The ticket table has a "Catégorie" column just before "Statut", on the Tickets page and on the customer page.
- **AC-9**: Filter. The Tickets page has a "Toutes les catégories" dropdown that filters by one category and works together with the other filters, the search and the paging. "Effacer les filtres" clears it too.
- **AC-10**: URL. The filter lives in the URL (`?category=network`): a reload or a shared link keeps it. An unknown value in the page URL means no filter. The API answers 400 to an unknown `category` value.
- **AC-11**: Demo data. After `npm run db:seed`, the 10 tickets have the categories listed in *Guess rules*, so each of the six categories has at least one ticket. The number of history entries stays 43.
- **AC-12**: Contract. The OpenAPI document describes the category in the ticket, the two inputs, the list filter and the history change, and the client `src/types.ts` mirrors it.

**Out of scope**: an admin page for categories, several categories per ticket, filtering by several categories at once, finding tickets by typing a category name in the search box, figures on the dashboard.

## Decision

**Chosen option**: Option 1: A Postgres enum column on `tickets`

Add a required `category` enum column to `tickets`, and carry it through the create, edit, list and history paths that `priority` already uses.

**Implementation skills**: `prisma-cli` (`prisma/skills`, `.claude/skills/prisma-cli/`) · `prisma-client-api` (`prisma/skills`, `.claude/skills/prisma-client-api/`) · `supabase-postgres-best-practices` (`supabase/agent-skills`, `.claude/skills/supabase-postgres-best-practices/`) · `vitest-unit-testing` (`perdolique/workflow`, `.claude/skills/vitest-unit-testing/`) · `msw` (`anivar/msw-skill`, `.claude/skills/msw/`)

## Feature design

**Data model sketch** (the target; one migration, no new table and no new relationship):

| Column of `tickets` | Type | Rules |
|---|---|---|
| `category` | enum `ticket_category` | required, no default, index `tickets_category_idx` |

| Value, in this order | Label |
|---|---|
| `hardware` | Matériel |
| `software` | Logiciel |
| `network` | Réseau |
| `account` | Compte et accès |
| `billing` | Facturation |
| `other` | Autre |

Prisma: enum `TicketCategory` (`@@map("ticket_category")`), `category TicketCategory` and `@@index([category])` on `Ticket`.

**Guess rules** (used once, by the migration). They look at the title only, ignore case, and the first match wins:

| Order | The title contains | Category | Demo tickets |
|---|---|---|---|
| 1 | imprimante, écran, clavier, ordinateur, scanner | `hardware` | Imprimante réseau hors ligne chez le client |
| 2 | réseau, wifi, vpn, inaccessible | `network` | Site vitrine inaccessible |
| 3 | connecter, mot de passe, compte, utilisateur | `account` | Impossible de se connecter au portail client · Ajout d'un utilisateur au compte entreprise |
| 4 | factur | `billing` | Factures introuvables (then "Factures de septembre…") |
| 5 | erreur, application, export, notification | `software` | Erreur 504 sur la page de paiement · L'application mobile se ferme au démarrage · Export CSV vide · Notifications SMS non reçues |
| 6 | none of these | `other` | Changement d'adresse de livraison |

Migration, created with `--create-only`. Prisma generates one `ADD COLUMN … NOT NULL`, which fails on a table with rows, so replace it by hand with three steps:

```sql
ALTER TABLE "tickets" ADD COLUMN "category" "ticket_category";

UPDATE "tickets" SET "category" = (CASE
  WHEN title ~* 'imprimante|[ée]cran|clavier|ordinateur|scanner' THEN 'hardware'
  WHEN title ~* 'r[ée]seau|wifi|vpn|inaccessible' THEN 'network'
  WHEN title ~* 'connecter|mot de passe|compte|utilisateur' THEN 'account'
  WHEN title ~* 'factur' THEN 'billing'
  WHEN title ~* 'erreur|application|export|notification' THEN 'software'
  ELSE 'other'
END)::"ticket_category";

ALTER TABLE "tickets" ALTER COLUMN "category" SET NOT NULL;
```

**State transitions**: none. The ticket lifecycle is unchanged.

**API surface** (no new route, no new error code):

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/tickets` | POST | adds `category` (required) | ticket with `category` | staff | 400 `VALIDATION_ERROR` |
| `/api/tickets/:id` | PUT | adds `category` (required) | ticket with `category` | admin, creator or assigned agent | 400, 403, 409 as today |
| `/api/tickets` | GET | adds `category` (optional, one value) | tickets with `category` | staff | 400 for an unknown value |
| `/api/tickets/:id/activity` | GET | none | a change can be `{ field: 'category', from, to }` | staff | as today |

Every other route that returns a ticket returns its `category` too, since they share `ticketSelect`.

**Server design**:
- `tickets.schemas.ts`: one `category` field, `z.enum(TicketCategory, { error: 'Choisissez une catégorie.' })`, in the create and update schemas, without a default. An optional one in `listTicketsQuery`.
- `tickets.service.ts`: `category` in `ticketSelect`, `ticketStateSelect`, the `where` of `listTickets`, and the `fields` compared by `updateTicket`. The writes already spread the input.
- Order inside a history entry: `title`, `description`, `requester`, `category`, `priority`, `dueAt`.
- `activity.service.ts`: `Change<'category', TicketCategory>` in `ActivityChange`. The `changes` column needs no migration.

**Client surface**:
- `format.ts`: `CATEGORY_LABELS` as a `Record<TicketCategory, string>`, in the order above, and `CATEGORIES`, the list of its keys. The form and the filter share it, so a new category cannot be missing from one of them.
- `TicketSheet`: a native select between "Titre" and "Description", with an empty first option "Choisir une catégorie". On creation the field has no default value.
- `ticket.schema.ts`: the same rule and the same message as the API.
- `TicketsPage`: the select, labelled "Catégorie", sits between the search box and the priority filter. It uses `pick` and `updateParams` like the priority filter, and counts in `filtered`.
- `TicketsTable`: the column is always shown, as plain text, not a badge. It comes after "Demandeur" when that column is there.
- `TicketPage`: plain text in the line under the title.
- `activity.ts`: the field label "Catégorie", and the values through `CATEGORY_LABELS`.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Create, edit | category | request body |
| Migration | category of an existing ticket | derived from `tickets.title` with *Guess rules* |
| Seed | category of each demo ticket | a field written in `prisma/seed.ts` |
| History | old category | ticket state read in the same transaction |
| History | new category | request body |
| List, ticket page, customer page | category | `tickets.category` |
| Every screen | French label | `CATEGORY_LABELS` in `format.ts` |
| Filter | selected category | `category` in the page URL |
| Filter | choices and their order | `CATEGORIES` |

**Key invariants**:
- A ticket always has exactly one category (NOT NULL column).
- Only the six values exist (Postgres enum).
- Nothing fills in a missing category: no default in the database, the API or the form.
- A category change and its history entry are saved together, or not at all (the existing transaction).

**Security model**:
- Read and filter: every signed in staff member. Choose at creation: every staff member. Change: the existing edit rule. No new permission.
- No personal data is involved.

**Configuration required**: none. No new dependency.

**Critical test scenarios**:
- Happy path: an agent creates a ticket with "Matériel", sees it on the ticket page, then finds it in the list filtered by "Matériel", verifies **AC-3**, **AC-7**, **AC-8**, **AC-9**.
- Missing choice: the form shows the message and sends nothing; the API called directly answers 400 on `category`, verifies **AC-3**, **AC-4**.
- Correction: a category changed with the title gives one history entry with both fields; the same category again gives none, verifies **AC-5**, **AC-6**.
- Permission: an agent who neither created the ticket nor is assigned to it gets 403, and a closed ticket gives 409, verifies **AC-5**.
- Filters together: category and priority return only the tickets that match both, and `total` counts only those, verifies **AC-9**.
- URL: `?category=network` opens the filtered list; `?category=abc` opens the full list, while the API called with `abc` answers 400, verifies **AC-10**.
- Migration: run on a copy of the local database that still holds the seeded tickets, it gives the ten categories above, the same `updated_at` and no new history entry, verifies **AC-1**, **AC-2**.

## Build plan

Tracer Bullet: the first slice takes the category from the database to the screen for one new ticket. The next ones add the correction, then the filter.

**Slice 1: a ticket gets its category, end to end**
1. [x] Prisma schema and migration (`npm run db:migrate -- --create-only`, then the three hand written steps), checked on the existing local tickets before any new seed, satisfies **AC-1**, **AC-2**.
2. [x] Seed: a category on each of the 10 tickets. `createTicket` in `src/test/factories.ts` gets one too, `other` by default, satisfies **AC-11**.
3. [x] API: create schema, `ticketSelect`, and the tests that create a ticket now send a category, satisfies **AC-4**.
4. [x] Client: types, labels, the select in `TicketSheet`, the line on the ticket page, the table column. Fixtures and the tests that fill the form follow, including `e2e/customers.spec.ts`, satisfies **AC-3**, **AC-7**, **AC-8**.

**Slice 2: correct it, and remember it**
5. [x] API: `category` in the update schema, the ticket state, the compared fields and `ActivityChange`. The tests that edit a ticket now send a category, satisfies **AC-4**, **AC-5**, **AC-6**.
6. [x] Client: the current category in the edit form, the label and values in `activity.ts`, satisfies **AC-5**, **AC-6**.

**Slice 3: filter, contract and hosted data**
7. [ ] The `category` filter in the API and on the Tickets page, kept in the URL, satisfies **AC-9**, **AC-10**.
8. [ ] OpenAPI: ticket, both inputs, list parameter, history change, satisfies **AC-12**.
9. [ ] Neon. **You run this yourself**: `npm run db:deploy:hosted` in `server/` applies the migration and keeps the data. No new seed is needed, since the guess gives the demo tickets the same categories as the seed, satisfies **AC-2**.

Between slices 1 and 2, the edit form already shows the select but the API ignores it. Do not push slice 1 alone.

## Consequences

**Positive**:
- "Show me the network problems" is one click and one link.
- Later reports by category get data that somebody chose.
- TypeScript refuses to compile until a new category has its label.

**Negative / tradeoffs**:
- Adding a category needs a migration and a deploy. Removing one is harder: Postgres cannot drop an enum value, so the type must be rebuilt after its tickets are moved.
- One more required field to fill for each ticket.
- Guessed categories look the same as chosen ones. A wrong guess stays until someone corrects it.
- The table has eight columns, so it scrolls sideways in its frame on smaller screens.
- `POST` and `PUT` now refuse requests without a category. Our client is the only known caller.
- People can still choose "Autre" too often. If it becomes the largest category, the list needs a new value.

**Neutral**:
- Tickets that existed before show no category entry in their history.

## Follow-up

- [ ] `/sync`: server `AGENTS.md` (`category` has no default on purpose; how to add a category) and client `AGENTS.md` (`CATEGORY_LABELS` and `CATEGORIES`).
- [ ] `docs/CONCEPTION.md` (column, enum, index, filter) and `docs/DESIGN-SYSTEM.md` (the category filter above the ticket table).
- [ ] Reports (deferred in the scope): the figures by category belong there.
