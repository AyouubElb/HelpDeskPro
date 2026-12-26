# Verify: Customers · spec 0005 · updated 2026-12-26
_Steps derived from spec 0005 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

A ticked box was run during the build, by a throwaway script or an existing test. Nothing here is covered by a new automated test yet: that is the job of `/test customers`.

## Database, seed and resets (verified 2026-12-26)
Code covered: server/prisma/schema.prisma, server/prisma/migrations/20261225124604_customers/migration.sql, server/prisma/seed.ts, server/src/test/db.ts, server/src/test/factories.ts
- [x] SQL on the dev database, rolled back: no requester (23502), no contact and uppercase email (23514), same email and company differing by case (23505), delete of a customer with tickets and of a company with customers (23001) are all refused → AC-1
- [x] Seed: 3 companies, 7 customers (one email only, one phone only, one without company, one without tickets), 10 tickets with a requester, `.example` emails → AC-2
- [x] Neon reset, migrated and seeded; API run with `npm run dev:hosted`: login, 10 tickets with a requester, 7 customers, company search ignores case → AC-2
- [x] `npm run test:int` (29/29) and `npm run test:e2e` (3/3) run on the new schema → AC-2

## Requester on tickets (verified 2026-12-26)
Code covered: server/src/modules/tickets/tickets.schemas.ts, server/src/modules/tickets/tickets.service.ts, client/src/components/RequesterPicker.tsx, client/src/components/CustomerForm.tsx, client/src/components/TicketSheet.tsx, client/src/components/TicketPanels.tsx, client/src/lib/schemas/
- [x] `POST /api/tickets` without `requesterId` → 400 `VALIDATION_ERROR`; unknown id → 400 `INVALID_REQUESTER` → AC-3
- [x] Empty form submit → "Choisissez un demandeur.", focus on the picker → AC-3
- [x] Picker: "pharmacie" lists 3 customers in one request, arrow and Enter pick without submitting, Escape closes only the list, no match shows the create line, the chip clears → AC-4
- [ ] Picker with a screen reader: the highlighted option is announced → AC-4
- [x] "+ Créer « … »" opens the dialog prefilled; cancel and Escape leave the ticket form unchanged; save selects the customer → AC-5
- [x] Change the requester: creator and admin 200, unrelated agent 403, closed ticket 409 `TICKET_CLOSED` → AC-8
- [x] Requester card: a missing company, email or phone is left out; `mailto:` and `tel:` links; the name opens the customer page → AC-10

## Customer rules and companies (verified 2026-12-26)
Code covered: server/src/modules/customers/, server/src/lib/errors.ts, client/src/lib/api/companies.api.ts, client/src/lib/hooks/useCustomers.ts
- [x] Name, email and phone limits → 400 on the right field; values trimmed, email in lowercase, phone kept as typed → AC-6
- [x] Same email in another case → 409 `CUSTOMER_EMAIL_TAKEN` under the email field; two creations at once → one 201, one 409 (5 rounds) → AC-6
- [x] Company linked ignoring case with the stored spelling, created when new, 8 creations at once → 1 company → AC-7
- [x] Clearing or changing the company, or deleting the customer, removes a company left without customers → AC-7

## Clients list and customer page (verified 2026-12-26)
Code covered: client/src/pages/CustomersPage.tsx, client/src/pages/CustomerPage.tsx, client/src/components/TicketsTable.tsx, client/src/components/SearchBox.tsx, client/src/components/Pagination.tsx, client/src/components/ConfirmDelete.tsx, client/src/lib/hooks/useListParams.ts, client/src/lib/hooks/customerKeys.ts, client/src/lib/ticketRules.ts
- [x] Menu entry, columns, order, search by name, company, email and phone, page 2, both empty states, create then open the new customer, phone width → AC-11
- [x] Tickets page still works on the shared pieces: search, filters, page 2, back and forward, "Effacer les filtres" → AC-11
- [x] Customer page: details, tickets newest first, 10 per page with the page in the URL, no tickets, unknown and malformed id, retry after a failed request → AC-12
- [x] Edit: filled form, cancel, contact and duplicate email errors, save; the ticket page shows the new name → AC-13
- [ ] Two people save the same customer: the last one wins → AC-13
- [x] Delete: no button for an agent (API 403); disabled with the reason when there are tickets; a ticket created while the dialog is open → 409 shown, then disabled; otherwise deleted and back to the list → AC-14
- [x] Ticket creation racing a customer delete, 100 rounds: either the ticket or the delete is refused, never a 500 → AC-14

## Ticket list and contract (verified 2026-12-26)
Code covered: server/src/lib/search.ts, server/src/docs/openapi.ts, client/src/pages/TicketsPage.tsx, client/src/types.ts
- [x] Column "Demandeur" with the company below, absent from the customer page → AC-9
- [x] Search results equal a filter done by hand, including a ticket only its company can match → AC-9
- [x] `%`, `_` and `\` are searched as plain text on tickets, customers and companies → AC-9
- [x] The 20 documented routes equal the real ones; real answers match the documented schemas; every documented status of the customer and company routes was produced → AC-15

## Value sourcing
- [x] Ticket count: `_count.tickets`; creating or deleting a ticket refreshes it at once (ticket mutations invalidate `customerKeys.all`)
- [x] Customer page tickets: `GET /api/tickets?requester=<id>&page=<URL page>`
- [x] Delete button: current user role and `ticketCount`, through `canDeleteCustomer`
- [x] Requester name on tickets: `ticket.requester`; a customer edit invalidates `ticketKeys.all`

## Differences from the spec
- **Company creation**: `createMany` with `skipDuplicates`, then a read, instead of an upsert. Prisma runs this upsert as a read then an insert, which failed when requests raced (133 of 160 calls); the replacement passed 160 of 160.
- **Customer delete**: no ticket count before the delete. The foreign key decides, and its error becomes 409 `CUSTOMER_HAS_TICKETS`. A count could be outdated by the time the delete runs.
- **Customer create**: does not invalidate `ticketKeys.all`, since a new customer is on no ticket yet. Edit does. Delete does not, since only a customer without tickets can be deleted.
- **Customer writes**: create, edit and delete first lock the `companies` table. Without it, two at once could leave an empty company or answer 500.
- **Search**: wildcard characters are escaped, which also fixes the existing ticket search.

## Known limits
- Ticket search now reads customers and companies too, so it probably no longer uses the trigram indexes on title and description. The query plan was not measured.
- The generated `CustomerInput` schema shows email, phone and company as plain text without their limits; the route description gives the main ones.
