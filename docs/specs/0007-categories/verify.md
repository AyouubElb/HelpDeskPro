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

## Correct and remember (verified 2026-12-28)
Code covered: server/src/modules/tickets/tickets.schemas.ts, server/src/modules/tickets/tickets.service.ts, server/src/modules/activity/activity.service.ts, server/prisma/seed.ts, client/src/types.ts, client/src/lib/activity.ts, client/src/components/TicketSheet.tsx
- [x] `PUT /api/tickets/:id` with a missing, empty, null or unknown category → 400 `VALIDATION_ERROR`, "Choisissez une catégorie." on `category`, no history entry → AC-4
- [x] The creator, then the assigned agent, change the category → 200 with the new category → AC-5
- [x] Another agent → 403; the admin on a closed ticket → 409; the category stays the same and nothing is logged → AC-5
- [x] "Modifier le ticket" shows the current category; back to "Choisir une catégorie" → the message, no request sent → AC-5
- [x] Change "Logiciel" to "Réseau" → the line under the title follows, and "Activité" shows "Catégorie : Logiciel → Réseau" → AC-5, AC-6
- [x] Save the same category again → still one history entry → AC-6

## Automated tests already in the repo
- server/src/modules/activity/activity.int.test.ts: one edit of every field lists the category between the requester and the priority → AC-6
- client/src/lib/activity.test.ts: a category change is shown with its French labels → AC-6
- client/src/pages/TicketsPage.test.tsx: the form sends the chosen category → AC-3
- client/e2e/customers.spec.ts: a ticket is created with "Matériel" → AC-3

## Still for /test to lock
- `POST` returns the category, and refuses a missing or unknown one → AC-4
- The form refuses a missing choice and sends nothing → AC-3
- The category on the ticket page and in the table → AC-7, AC-8
- `PUT` refuses a missing or unknown category → AC-4
- The edit form shows the current category and sends the new one → AC-5

## Acceptance criteria coverage
- Done: AC-1, AC-3, AC-4, AC-5, AC-6, AC-7, AC-8, AC-11 · Partly: AC-2 (Neon left) · Not built yet: AC-9, AC-10, AC-12
