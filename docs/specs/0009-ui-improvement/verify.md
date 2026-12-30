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

## Still to do from the spec
- `ConfirmDelete` becomes `ConfirmDialog` with the question before leaving the ticket form (task 10).
- `Panel` has no `tone` option: only the "En retard" tile needs the red line, and it is not a `Panel`.

## Still for /test to lock
- `Initials`: two letters from a longer name, "?" without a name → AC-3
