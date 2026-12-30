# 0009. UI improvement: Registre in ballpoint blue

**Date**: 2026-12-29
**Status**: In Progress

## Summary

The notebook look ("Registre") and its buttons stay. The purple becomes ballpoint blue, tables and cards get finer details, and the app becomes usable on a phone. The login page becomes an open notebook that shows what the app does, with two demo buttons for visitors. Only the client changes: no new table, no API change and no new library.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As a portfolio visitor, I want to understand the app from the login page and enter with one click, so that I can try it at once.
- As an agent, I want to see all the important facts of a ticket in one row, without scrolling sideways, so that I choose my next ticket faster.
- As an agent on my phone, I want to read the list and change a status without zooming or searching, so that I can work away from my desk.

**Acceptance criteria**:

*Color and cards*
- **AC-1**: No purple is left in the app. Buttons, links, active menu and tabs, focus outline, paper lines, the "En cours" stamp and the "Créés" bars use the blue tokens of this spec. Green, red, the gray inks and the red margin line do not change.
- **AC-2**: Every titled card is an index card: a small icon and the title in the header, a blue ink line under it, then the content, with thin lines between label and value rows. This covers the dashboard, the ticket page and the customer page. The header line of the "En retard" tile is red when its number is above 0.
- **AC-3**: The side menu shows an icon before each entry. A person's initials appear in a small square before their name in the "Assigné à" column, comments, activity and the menu. A ticket without an agent shows a dashed square with "?".

*Tables*
- **AC-4**: The ticket table has six columns: Ticket (title, then category and creation date below), Demandeur (name, then company below), Statut, Priorité, Assigné à, Échéance SLA. The customer page shows the same table without "Demandeur". The client table has four: Nom (company below), Email, Téléphone, Tickets.
- **AC-5**: With the demo data, the ticket table shows all its columns with no sideways scroll on screens 1280, 1366 and 1440 px wide.
- **AC-6**: The deadline is given in time left or time late. Late: the "En retard" stamp and "de 1 j 4 h". Still on time: "Dans 1 j 8 h" with the full date below. Finished: "Respecté" or "Dépassé", as today. Pointing at a duration shows the full date, and the ticket page always shows it.
- **AC-7**: A late ticket has a red mark at the left edge of its row.
- **AC-8**: Clicking anywhere on a row of the ticket or client table opens its page. The title or name stays a real link: Tab and Enter, Ctrl click and middle click work as on any link.
- **AC-9**: Pagination. Up to 7 pages: every number. More: the first page, the last page, the current page and its neighbours, with "…" for the rest, never more than 7 places. The two arrows are always there, disabled at the ends. On a phone: the two arrows with "Page 5 sur 50" between them. The range ("33 à 40 sur 397 tickets") stays.
- **AC-10**: A page number that is too high shows "Cette page n'existe pas" and a "Voir la première page" button, on the ticket list, the client list and the tickets of a customer. The filters are kept.

*Phone*
- **AC-11**: Under 768 px, the menu is a bar fixed at the bottom with the three entries (icon and label). The logo, the user's initials and a "Se déconnecter" icon button are in one line at the top. The red margin line and its empty space are gone. Nothing important is hidden behind the bottom bar, notifications included.
- **AC-12**: When there is no room for the table, each row becomes an entry: title, then requester and company, then status, priority and deadline. Client entries show name, company, email, phone and number of tickets. Column titles are not shown but still read by screen readers.
- **AC-13**: When the ticket page is in one column, the order is: status, assignment, description, comments and activity, requester, SLA.
- **AC-14**: No page scrolls sideways at 360 px and 390 px.

*Login*
- **AC-15**: The login page is an open notebook on a blue ground. The left page shows "Registre du support", today's date and four example tickets with their stamps, and a large "Résolu" stamp lands on it once when the page loads. The form is the right page. With reduced motion, the stamp is simply there. The left page is quieter than the form (lighter text) and hidden from screen readers.
- **AC-16**: Under 900 px, the left page becomes a short strip above the form: its title, one example and the stamp. From 1440 px, a pen lies beside the notebook.
- **AC-17**: The cursor is ready in the e-mail field on a computer. On a touch screen it is not, so the keyboard does not cover the page.
- **AC-18**: With the demo setting on, "Comme Admin" and "Comme Agent" sign in with one click as Nadia Benali and Youssef Amrani, and an error shows in the same place as for the form. With the setting off or missing, neither the buttons nor "ou essayer la démo" appear.

*Forms and documents*
- **AC-19**: In the ticket form, Esc, ✕ or "Annuler" asks "Abandonner la saisie ?" when something was changed. "Continuer la saisie" keeps the form and its text; "Oui, abandonner" closes it. With no change, or after a successful save, it closes without asking.
- **AC-20**: Keyboard and contrast stay good: visible focus everywhere, and at least 4.5 to 1 between text and its background.
- **AC-21**: `docs/DESIGN-SYSTEM.md` describes the new rules, `docs/DESIGN-SYSTEM.html` is deleted and nothing points to it, and the README shows four real screenshots (login, dashboard, ticket list, ticket page).

**Out of scope**: dark theme, translations, new filters, any API or data change, the other items of Small fixes (18), putting the demo online (4).

## Decision

**Chosen option**: Option 1: Polish Registre in place

Change the color tokens and the shared components, then apply them to every page, with no component library.

**Implementation skills**: `vitest-unit-testing` (`perdolique/workflow`, `.claude/skills/vitest-unit-testing/`) · `msw` (`anivar/msw-skill`, `.claude/skills/msw/`) · `playwright-cli` (`@playwright/cli`, `.claude/skills/playwright-cli/`)

**Visual reference**: two private pages, chosen settings in brackets. [Color and components](https://claude.ai/artifact/Fja93BiLmyP3pbcYp47tJb) (Ballpoint blue, Two lines, Index card) and [Login and pagination](https://claude.ai/artifact/Q4Rae3P1F9BSbenfszrdoY) (Open register). Where a drawing and this spec differ, the spec wins.

## Feature design

**Data model sketch**: no change, no migration. **API surface**: no change.

**Color tokens** (`client/src/index.css`, same names, new values):

| Token | Today | New | Contrast |
|---|---|---|---|
| `main` | `#6050dc` | `#2b4fc2` | white text on it: 7.0 |
| `main-hover` | `#4f40c4` | `#1f3d9e` | |
| `tint` | `#eeebfd` | `#e8edfb` | `main-text` on it: 7.7 |
| `main-text` | `#3f35b5` | `#2341a0` | on a card: 8.8 |
| paper lines (`ruled`) | `rgb(96 80 220 / 0.09)` | `rgb(43 79 194 / 0.1)` | |

The gray hover of table rows (`#f7f7fb`) becomes `tint`.

**Shared components** (`client/src/components/`):
- `Panel` (new): props `title`, `icon`, `children`, and optional `aside` (the period buttons of the chart) and `tone="late"`. It renders a `section` with an `h2`, and replaces the repeated `section.card.panel` plus `h2.cap`. Tiles use the same look but keep a plain label instead of a heading. On the ticket page, the comments and activity tabs sit in the header of their card, on the ink line. The customer details get the title "Coordonnées".
- `Initials` (new): first letter of the first two words of a name, `aria-hidden`, since the name is always written beside it. On the phone top line, where it stands alone, it carries the name as its accessible label.
- `Icons.tsx`: copy the paths of the needed Phosphor icons (regular), as today. No icon package.
- The headers of the ticket panel and of the dialogs use the same ink line. Empty, error and loading boxes keep their shape; the loading rows follow the new columns.
- `ConfirmDelete` is renamed `ConfirmDialog`, since it now confirms more than deletions.

**Tables**:
- One table in the page, for every screen size. The frame is a CSS container (a box whose own width decides the style): under 830 px, `index.css` turns each row into an entry with a grid. Do not render a second list for phones.
- Changing `display` can make some browsers forget that this is a table, so write the roles by hand (`table`, `rowgroup`, `row`, `columnheader`, `cell`).
- Entries hide the category, creation date and agent. Customer entries hide nothing.
- Row click: the row is `position: relative` and the link has an `::after` that covers it. No click handler. If a browser fails the AC-8 check, only then add one.
- The small tables ("Charge par agent", "Voir les chiffres") get the new lines but stay tables on a phone. "À traiter en priorité" uses the same deadline display, red mark and row click.

**Durations** (`formatDuration(iso)` in `src/lib/format.ts`, the time between now and a date, in both directions):

| Time | Text |
|---|---|
| 24 h or more | days and hours: `1 j 4 h`, or `2 j` when no hour is left |
| 1 h to 24 h | whole hours: `11 h` |
| under 1 h | minutes: `35 min`, at least `1 min` |

Round down. `slaStatus` from the API decides the words ("En retard" or "Dans"), and the browser clock only the number. Write "de 11 h", never "depuis 11 h", which reads as "since 11 o'clock". The text is computed when the list is drawn, with no timer.

**Pagination**: a pure function `pageItems(page, totalPages)` gives the places:
- 7 pages or fewer: all of them.
- `page` up to 4: `1 2 3 4 5 … n`.
- `page` from `n - 3`: `1 … n-4 n-3 n-2 n-1 n`.
- otherwise: `1 … page-1 page page+1 … n`.

The current page has an ink border and the ink shadow. The period buttons of the chart use the same style. Arrow buttons are named "Page précédente" and "Page suivante".

**Page too high**: the list is empty and `meta.total` is above 0. This check comes before the "no result" and "no ticket yet" messages. The activity tab already has its own message and keeps it.

**Phone layout**:
- One `AppLayout` with one menu and one logout button, moved by CSS at 768 px. The page gets a bottom space as high as the bar, and the notifications a bottom offset.
- Ticket page: three blocks in this order in the code: status with assignment, then description with comments, then requester with SLA. From 1024 px, a grid puts the first and third in the right column and the second on the left. So on a computer "Assignation" now comes before "Demandeur".

**Login page**:
- The drawing lives in its own component, `components/LoginRegister.tsx` (left page, stamp, pen). Everything is HTML, CSS and inline SVG, with no image file.
- The four examples are fixed text in the code, and the date is `formatToday()`. No request is sent before signing in.
- The sentence under "Connexion": "Le registre du support : chaque demande, son agent, son échéance."
- Cursor: `autoFocus` when `matchMedia('(hover: hover) and (pointer: fine)')` matches. jsdom has no `matchMedia`, so `src/test/setup.ts` gets a small replacement.
- Demo buttons call the existing `useLogin` with the two demo accounts. While signing in, the three buttons are disabled and the clicked one shows the spinner.

**Leaving the ticket form**:
- `formState.isDirty` tells if something changed. `setValue('requesterId')` needs `shouldDirty: true`, or choosing a requester would not count.
- Esc arrives as the dialog's `cancel` event: prevent it when the form is dirty, and open the question. ✕ and "Annuler" go through the same function. A successful save closes the dialog directly.
- Text: title "Abandonner la saisie ?", body "Ce que vous avez écrit sera perdu.".

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Ticket row | title, category, creation date, requester, company, agent, status, priority | the ticket, as sent by the API today |
| Ticket row | late, on time, respected or missed | `slaStatus` from the API |
| Ticket row | duration | `dueAt` compared with the browser clock |
| Client row | company, email, phone, number of tickets | the customer, as sent by the API today |
| Initials | two letters | the person's `name` |
| Pagination | places, "Page 5 sur 50" | `meta.totalPages` and the page in the URL |
| Page too high | that it is too high | empty `data` and `meta.total` above 0 |
| Login, left page | date | `formatToday()`, browser clock |
| Login, left page | example tickets | fixed text in `LoginRegister.tsx`, taken from the seed |
| Login | show the demo buttons | `VITE_DEMO_LOGIN` |
| Login | demo e-mails and passwords | constants in the client, the same as the seed and the README |
| Ticket form | something changed | `formState.isDirty` |

**Key invariants**:
- Red still means "act now", with the chart as the only exception. The mark of a late row follows it.
- One main colored button per screen. The demo buttons are secondary buttons.
- Pages use the color tokens, never raw colors.
- Status, lateness and priority are always written in words, never only shown by a color or a mark.

**Security model**:
- No permission changes. The demo buttons use the normal login route and its limits.
- Demo passwords are public by design: they are already in the README and the seed. The setting only decides if the buttons are shown. Never turn it on for an installation with real data.
- No regulated data is involved.

**Configuration required**:
- `VITE_DEMO_LOGIN`: `true` shows the demo buttons; anything else, or nothing, hides them. `true` in `client/.env.example`, documented in the README, typed in `vite-env.d.ts`. Vite reads it at build time, so a change needs a new build.

**Critical test scenarios**:
- `formatDuration`: 28 h gives `1 j 4 h`, 48 h gives `2 j`, 11 h 50 gives `11 h`, 59 min gives `59 min`, 10 s gives `1 min`, in both directions, verifies **AC-6**.
- `pageItems`: pages 1, 4, 5, 47 and 50 of 50; 7 pages; 8 pages, verifies **AC-9**.
- `/tickets?page=99&status=open` with tickets: the message, then the button opens page 1 and keeps the status, verifies **AC-10**.
- Ticket form: type, press Esc, keep, and the text is still there; Esc again and abandon closes it; an untouched form closes at once; choosing only a requester counts as a change, verifies **AC-19**.
- Demo buttons: setting on, "Comme Agent" sends Youssef's account and opens the dashboard; setting off, no button, verifies **AC-18**.
- Real browser: a click in the middle of a row opens the ticket, and Ctrl click opens a new tab, verifies **AC-8**.
- Real browser: page and table widths at 360, 390, 768, 1024, 1280, 1366 and 1440 px, verifies **AC-5**, **AC-11**, **AC-12**, **AC-14**.

## Build plan

Tracer Bullet: each slice is a complete visible improvement, on every page it touches, with `npm run check` green and one commit.

**Slice 1: blue ink and index cards**
1. [ ] Color tokens, paper lines and row hover. Correct the comment at the top of `index.css`, which points to the deleted HTML file, satisfies **AC-1**, **AC-20**.
2. [ ] `Panel`, `Initials` and the icons, then every card, tile, dialog header and the side menu, satisfies **AC-2**, **AC-3**.

**Slice 2: tables and pagination**
3. [ ] `formatDuration` and the new deadline display, satisfies **AC-6**.
4. [ ] The ticket table, the client table and "À traiter en priorité": columns, late mark, row click, satisfies **AC-4**, **AC-5**, **AC-7**, **AC-8**.
5. [ ] `pageItems`, the new `Pagination` and the page too high message, satisfies **AC-9**, **AC-10**.

**Slice 3: phone**
6. [ ] Top line, bottom menu and page margins, satisfies **AC-11**, **AC-14**.
7. [ ] Table rows as entries, the short pagination and the order of the ticket page, satisfies **AC-9**, **AC-12**, **AC-13**, **AC-14**.

**Slice 4: login**
8. [ ] The open register, its phone strip, the stamp, the pen and the cursor, satisfies **AC-15**, **AC-16**, **AC-17**.
9. [ ] `VITE_DEMO_LOGIN` and the two demo buttons, satisfies **AC-18**.

**Slice 5: form warning and documents**
10. [ ] The question before leaving the ticket form, satisfies **AC-19**.
11. [ ] `DESIGN-SYSTEM.md`, removal of the HTML file and its links, README screenshots in `docs/screenshots/`, satisfies **AC-21**.

Existing tests to adjust, because the page really changes: `TicketsPage.test.tsx` looks for a category cell, and `CustomersPage.test.tsx` lists five cells per row. Change what they look for, not what they protect.

## Consequences

**Positive**:
- A visitor understands the app and is inside it in one click.
- Everything about a ticket fits on a laptop and on a phone.
- One `Panel` replaces ten copies of the same card code, so the next card is right from the start.

**Negative / tradeoffs**:
- Rows are taller with two lines. With 8 tickets per page the list still fits, but it shows less than one line rows would.
- Text inside a clickable row can no longer be selected with the mouse. It can be copied from the ticket page.
- "de 1 j 4 h" gets old when a page stays open, until the next refresh.
- On a phone, the category and the agent are only on the ticket page.
- The customer form still closes without a warning. It has four short fields.
- The login drawing is code we maintain, for one page.
- README screenshots must be taken again when the look changes.

**Neutral**:
- "Votre session reste ouverte 8 heures." leaves the login page. The README still says it.
- `git revert` of a slice is enough to go back. No data is involved.

## Follow-up

- [ ] `docs/IMPROVEMENTS.md`: tick the pagination, page out of range and unsaved changes items. Small fixes (18) keeps the rest.
- [ ] Live demo (4): set `VITE_DEMO_LOGIN` for the hosted build, decide what happens when visitors change or delete the shared demo data, and add the demo link and a short English intro to the README.
- [ ] `/sync`: `client/AGENTS.md` (`Panel`, tables that become entries, `VITE_DEMO_LOGIN`, `matchMedia` in the tests).
