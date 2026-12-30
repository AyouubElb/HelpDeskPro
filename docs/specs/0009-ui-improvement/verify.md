# Verify: UI improvement · spec 0009 · updated 2026-12-30
_Steps derived from spec 0009 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

A ticked box was run and seen passing on the date of its section.

## Blue ink and index cards (verified 2026-12-30)
Code covered: client/src/index.css, client/src/components/Icons.tsx, client/src/components/Panel.tsx, client/src/components/Initials.tsx, client/src/components/AppLayout.tsx, client/src/components/TicketPanels.tsx, client/src/components/TicketsChart.tsx, client/src/components/TicketsTable.tsx, client/src/components/CommentsPanel.tsx, client/src/components/ActivityPanel.tsx, client/src/components/TicketSheet.tsx, client/src/components/CustomerForm.tsx, client/src/components/ConfirmDialog.tsx, client/src/pages/DashboardPage.tsx, client/src/pages/TicketPage.tsx, client/src/pages/CustomerPage.tsx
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

## Phone (verified 2026-12-30)
Code covered: client/src/index.css, client/src/main.tsx, client/src/auth/ProtectedRoute.tsx, client/src/components/AppLayout.tsx, client/src/components/ErrorBoundaries.tsx, client/src/components/Icons.tsx, client/src/components/Pagination.tsx, client/src/components/TicketsTable.tsx, client/src/pages/CustomersPage.tsx, client/src/pages/LoginPage.tsx, client/src/pages/TicketPage.tsx

Browser steps ran in Chromium with the demo data, at phone sizes but not on a real phone.
- [x] 360 and 390 px → the menu is fixed at the bottom with three entries; logo, initials and a 40 px logout button in one line at the top; at 768 and 1280 px → the side menu → AC-11
- [x] 360, 390 and 700 px → no red margin line and 16 px on each side; from 768 px → the line is back → AC-11
- [x] End of every page at 360 and 390 px → the content stops at least 24 px above the bar; Tab through the ticket list → no focused element behind it → AC-11
- [x] A faked logout error at 360, 390, 700, 768 and 1280 px → the notification is above the bar → AC-11
- [x] Ticket list and tickets of a customer at 360, 390, 768 and 1024 px → entries without category, date and agent; at 1280 and 1440 px → the table → AC-12
- [x] Client list at 360, 390, 768 and 1024 px → entries with name, company, email, phone and "Tickets : 2"; at 1280 px → the table → AC-12
- [x] Entries read as a screen reader sees them at 360 px → still a table with its titles, rows and cells; the title of a hidden column is hidden too → AC-12
- [x] A very long name, company and email (faked) at 360 px → they wrap, no sideways scroll → AC-12, AC-14
- [x] Entries of the three lists → each point tried belongs to its own link; the red mark is on late tickets only → AC-7, AC-8
- [x] A faked list of 50 pages at 360, 390 and 767 px → "Page 5 sur 50" between two 40 px arrows, disabled at the ends; at 768 and 1280 px → the numbers → AC-9
- [x] Ticket page at 360, 390 and 768 px, as the admin and as an agent → status, assignment, description, comments and activity, requester, SLA → AC-13
- [x] Ticket page at 1024 and 1280 px with 30 faked comments → two columns, 12 px between all the cards → AC-13
- [x] Login, dashboard, both lists, ticket page with its two tabs, client page, both forms and the delete question at 360 and 390 px → nothing scrolls sideways → AC-14
- [x] Client formatting, lint, types, 140 tests and build → pass
- [x] The 5 Playwright journeys → pass
- [ ] A real phone, with its keyboard open in a form → AC-11, AC-14
- [ ] Firefox and Safari → AC-11, AC-12
- [ ] The two full screen errors (session check failed, app crash) at 360 px → centered → AC-14

Differences from the spec, same result for the user:
- Entries use flex, not a grid, so the status, priority and deadline keep their natural width.
- On the phone top line, the user's name stays in the page for screen readers, instead of a label on `Initials`.

## Login (verified 2026-12-30)
Code covered: client/src/index.css, client/src/components/LoginRegister.tsx, client/src/pages/LoginPage.tsx, client/src/test/setup.ts, client/src/vite-env.d.ts, client/.env.example

Browser steps ran in Chromium.
- [x] Login page at 900, 1024, 1366 and 1440 px → two pages on a blue ground; the left one shows its title, today's date, four examples with their stamps and the large "Résolu" → AC-15
- [x] Page load → the stamp lands once, and a refused login does not replay it; with reduced motion → it is there at once, with no movement → AC-15
- [x] 360, 390, 768 and 899 px → a strip above the form with the title, one example and the stamp → AC-16
- [x] 1439 px → no pen; 1440 and 1920 px → the pen beside the notebook; at 1440 px with a visible scrollbar → no sideways scroll → AC-16
- [x] 360, 390, 768, 899, 900, 1024, 1366 and 1440 px → nothing scrolls sideways → AC-14
- [x] Computer screen, and a 390 px window on a computer → the cursor is in the e-mail field; simulated touch phone (Pixel 7) → it is not → AC-17
- [x] Setting on, local API → "Comme Admin" opens the dashboard as Nadia Benali, "Comme Agent" as Youssef Amrani → AC-18
- [x] A faked slow login → the three buttons are disabled and only the clicked one has the spinner; a faked refusal → the message shows above the fields and the buttons work again → AC-18
- [x] Setting empty → no demo button and no "ou essayer la démo" → AC-18
- [x] Client formatting, lint, types, 142 tests and build → pass
- [x] The 5 Playwright journeys → pass
- [ ] Login page with a screen reader → the left page is not read → AC-15
- [ ] A real phone → the keyboard stays closed until a field is touched → AC-17
- [ ] Firefox and Safari → AC-15, AC-16

## Form warning and documents (verified 2026-12-30)
Code covered: client/src/components/ConfirmDialog.tsx, client/src/components/TicketSheet.tsx, client/src/pages/TicketPage.tsx, client/src/pages/CustomerPage.tsx, docs/DESIGN-SYSTEM.md, docs/screenshots, README.md

Browser steps ran in Chromium, as the admin, with the demo data.
- [x] New ticket and "Modifier" with no change, Esc → the form closes at once → AC-19
- [x] Type a title, press Esc five times → the question opens and closes in turn, the form and its text stay → AC-19
- [x] "Continuer la saisie" → back in the form with the text; "Oui, abandonner" → both close, nothing is saved, and the focus is on the button that opened the form → AC-19, AC-20
- [x] Esc with the customer list open → only the list closes → AC-19
- [x] Change the title of an existing ticket, Esc → the question → AC-19
- [x] The question at 360 px → it fits, no sideways scroll → AC-14, AC-19
- [ ] Save a ticket after a change → it closes without the question → AC-19 (creating one is covered by a Playwright journey, editing one was not tried)
- [ ] Back button of an Android phone in a changed form → the question → AC-19
- [x] Search "violet", the old color values and the HTML file name outside the specs and the scope → none left; every color of the design document is in `index.css` → AC-21
- [x] README → four screenshots taken from the app, every link to a local file works → AC-21
- [x] Client formatting, lint, types, 145 tests and build → pass
- [x] The 5 Playwright journeys → pass

In one of three full browser runs, "Modifier" was not found within 10 s after opening a ticket. Twelve more tries of that step passed, and the cause is not known.

Differences from the spec:
- The form listens for the Esc key as well as the `cancel` event. With `cancel` alone, Chrome closes the form without asking after several Esc.
- `Panel` has no `tone` option: only the "En retard" tile needs the red line, and it is not a `Panel`.

## Automated tests already in the repo
- `client/src/lib/format.test.ts`: `formatDuration`, five durations in both directions → AC-6
- `client/src/pages/DashboardPage.test.tsx`: late and on time tickets in "À traiter en priorité" → AC-6
- `client/src/lib/pagination.test.ts`: `pageItems`, the cases of the spec → AC-9
- `client/src/pages/TicketsPage.test.tsx`: page too high, back to page 1 with the same filter → AC-10
- `client/src/pages/CustomersPage.test.tsx`: the four cells of a client row → AC-4
- `client/src/pages/LoginPage.test.tsx`: "Comme Agent" sends Youssef's account and opens the dashboard; no demo button when the setting is off → AC-18
- `client/src/pages/TicketsPage.test.tsx`: Esc asks, keeps the text, then abandons; an erased text does not ask; choosing only a requester asks → AC-19

## Still for /test to lock
- On a phone sized screen, a ticket opens from its entry and the menu is reachable at the bottom (Playwright) → AC-11, AC-12
- `Initials`: two letters from a longer name, "?" without a name → AC-3
- Several Esc in a real browser never close a changed form, and the focus goes back to the opening button (Playwright) → AC-19, AC-20
