# Verify: UI improvement · spec 0009 · updated 2026-12-30
_Steps derived from spec 0009 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

A ticked box was run and seen passing on the date of its section.

## Blue ink and index cards (verified 2026-12-30)
Code covered: client/src/index.css, client/src/components/Icons.tsx, client/src/components/Panel.tsx, client/src/components/Initials.tsx, client/src/components/AppLayout.tsx, client/src/components/TicketPanels.tsx, client/src/components/TicketsChart.tsx, client/src/components/TicketsTable.tsx, client/src/components/CommentsPanel.tsx, client/src/components/ActivityPanel.tsx, client/src/components/TicketSheet.tsx, client/src/components/CustomerForm.tsx, client/src/components/ConfirmDelete.tsx, client/src/pages/DashboardPage.tsx, client/src/pages/TicketPage.tsx, client/src/pages/CustomerPage.tsx
- [x] Search the old purple values in `client/src` → none left → AC-1
- [x] Login, dashboard, ticket list and ticket page in the browser → buttons, links, active menu, tabs, "En cours" stamp and "Créés" bars are blue; green, red and the margin line did not change → AC-1
- [x] Dashboard as the admin and as an agent, ticket page and customer page → every titled card has an icon, its title and the ink line; label and value rows have thin lines between them → AC-2
- [x] Dashboard with late tickets → the header line of "En retard" is red, the others are blue → AC-2
- [ ] Dashboard with no late ticket → the header line of "En retard" is blue → AC-2
- [x] Ticket panel, customer form and delete question → the ink line is under the title → AC-2
- [x] Side menu → an icon before each entry, the initials before the name → AC-3
- [x] Ticket table, comments → initials before each name; a ticket without an agent shows a dashed square with "?" → AC-3
- [ ] "Activité" tab → initials before each author → AC-3
- [x] Contrast calculated for the new pairs → from 5.25 (green on a hovered row) to 9.46 → AC-20
- [x] Tab through the first 9 stops of the dashboard → a 2 px blue outline each time → AC-20
- [ ] Tab through the ticket page, the customer page and the dialogs → visible focus everywhere → AC-20
- [x] Client formatting, lint, types, 126 tests and build → pass
- [x] The 5 Playwright journeys → pass. Three of them first failed on a login slower than 5 s while the computer was busy, and passed when run again with the same code

## Tables and pagination (verified 2026-12-30)
Code covered: client/src/index.css, client/src/lib/format.ts, client/src/lib/pagination.ts, client/src/components/Icons.tsx, client/src/components/PageStates.tsx, client/src/components/Pagination.tsx, client/src/components/TicketBadges.tsx, client/src/components/TicketsTable.tsx, client/src/pages/TicketsPage.tsx, client/src/pages/CustomersPage.tsx, client/src/pages/CustomerPage.tsx, client/src/pages/DashboardPage.tsx

Browser steps ran in Chromium, as the admin, with the demo data.
- [x] Ticket list → six columns; category and creation date under the title, company under the requester → AC-4
- [x] Client list → four columns, company under the name → AC-4
- [ ] Tickets of a customer → the same table without "Demandeur" → AC-4
- [x] Ticket list (both pages) and client list at 1280, 1366 and 1440 px → no sideways scroll → AC-5
- [x] Late ticket → "En retard" stamp and "de 1 j 18 h"; on time → "Dans 17 h" with the full date below; finished → "Respecté" or "Dépassé" → AC-6
- [x] Each ticket row, in the table and in "À traiter en priorité", carries "Échéance : " and the full date as its `title` → AC-6
- [x] Late rows in the ticket table and in "À traiter en priorité" → red mark at the left edge, only on them → AC-7
- [x] Every row of the ticket list, the client list and "À traiter en priorité" → each point tried across the row belongs to its own link → AC-8
- [x] Click and Ctrl click in the middle of a row in the three lists → the page opens, or a new tab opens and the list stays → AC-8
- [x] Ticket list, focus on the title and Enter → the ticket opens → AC-8
- [ ] Middle click on a row → a new tab → AC-8
- [ ] Row click in Firefox and Safari → AC-8
- [x] Ticket list with a faked answer of 50 pages, pages 1, 2, 4, 5 and 50 → 7 places at most, arrows disabled at the ends, range and filter kept → AC-9
- [x] Page 99 on the ticket list, the client list and the tickets of a customer → "Cette page n'existe pas", then the button opens the first page and keeps the filter or search → AC-10
- [x] A search with no result → still "Aucun ticket ne correspond" → AC-10
- [x] Client formatting, lint, types, 140 tests and build → pass
- [x] The 5 Playwright journeys → pass

## Still to do from the spec
- The short pagination of phones ("Page 5 sur 50") comes with the phone slice (task 7) → AC-9.
- `ConfirmDelete` becomes `ConfirmDialog` with the question before leaving the ticket form (task 10).
- `Panel` has no `tone` option: only the "En retard" tile needs the red line, and it is not a `Panel`.

## Automated tests already in the repo
- `client/src/lib/format.test.ts`: `formatDuration`, five durations in both directions → AC-6
- `client/src/pages/DashboardPage.test.tsx`: late and on time tickets in "À traiter en priorité" → AC-6
- `client/src/lib/pagination.test.ts`: `pageItems`, the cases of the spec → AC-9
- `client/src/pages/TicketsPage.test.tsx`: page too high, back to page 1 with the same filter → AC-10
- `client/src/pages/CustomersPage.test.tsx`: the four cells of a client row → AC-4

## Still for /test to lock
- `Initials`: two letters from a longer name, "?" without a name → AC-3
