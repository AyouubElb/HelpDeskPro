# Verify: Categories · spec 0007 · updated 2026-12-28
_Steps derived from spec 0007 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

A ticked box was run and seen passing on the date of its section.

## Column, migration and demo data (verified 2026-12-28)
Code covered: server/prisma/schema.prisma, server/prisma/migrations/20261228155306_categories/migration.sql, server/prisma/seed.ts
- [x] SQL: a ticket without a category, or with `printer`, is refused by Postgres; the column is NOT NULL with no default and `tickets_category_idx` exists → AC-1
- [x] Migration on a copy of the local database, then on the local database: the 10 tickets get the categories of *Guess rules*, `updated_at` is identical, still 10 history entries → AC-2
- [x] `npm run db:seed` → 10 tickets, the six categories used, 43 history entries → AC-11
- [ ] Neon, after `npm run db:deploy:hosted`: the tickets have their category and the data is kept → AC-2

The migration writes `[éÉe]` where the spec shows `[ée]`: a database with the `C` locale does not ignore the case of accented letters, so "Écran noir" would have become `other`.

## Create and display (verified 2026-12-28)
Code covered: server/src/modules/tickets/tickets.schemas.ts, server/src/modules/tickets/tickets.service.ts, client/src/lib/format.ts, client/src/lib/schemas/ticket.schema.ts, client/src/components/TicketSheet.tsx, client/src/components/TicketsTable.tsx, client/src/pages/TicketPage.tsx
- [x] `POST /api/tickets` with `hardware` → 201, and the category is in the ticket and in the list → AC-4
- [x] `POST /api/tickets` with a missing, empty, null or unknown category → 400 `VALIDATION_ERROR`, "Choisissez une catégorie." on `category`, nothing saved → AC-4
- [x] "Nouveau ticket" → the dropdown starts on "Choisir une catégorie", then the six labels in the order of the spec → AC-3
- [x] Save without a choice → the message under the field, focus on the dropdown, no request sent → AC-3
- [x] Create with "Matériel" → the ticket page shows "Matériel · Créé par … le …" → AC-3, AC-7
- [x] "Catégorie" column just before "Statut" on the Tickets page and on the customer page → AC-8

## Automated tests already in the repo
- client/src/pages/TicketsPage.test.tsx: the form sends the chosen category → AC-3
- client/e2e/customers.spec.ts: a ticket is created with "Matériel" → AC-3

## Still for /test to lock
- `POST` returns the category, and refuses a missing or unknown one → AC-4
- The form refuses a missing choice and sends nothing → AC-3
- The category on the ticket page and in the table → AC-7, AC-8

## Acceptance criteria coverage
- Done: AC-1, AC-3, AC-7, AC-8, AC-11 · Partly: AC-2 (Neon left), AC-4 (`PUT` left) · Not built yet: AC-5, AC-6, AC-9, AC-10, AC-12
