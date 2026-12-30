# 0009. UI improvement: rationale

## Context

The app works and has its own look: a ruled notebook page with a red margin, monospace titles, stamped statuses and buttons with an ink shadow. It is about to be shown in a portfolio, where a visitor judges it in a few seconds, often on a phone.

All six pages were looked at in a real browser with the demo data, as admin and as agent. What stood out:

| Where | Finding |
|---|---|
| Ticket list, laptop | The table needs 1148 px. Its frame has 970 px on a 1280 px screen, 1056 on 1366 and 1130 on 1440, so "Créé le" is cut off. |
| Ticket list, phone | Only the title can be read. Status, priority and deadline are off screen. |
| Ticket page, phone | The status and assignment buttons come after the description and all the comments. |
| Every page, phone | The menu takes three lines, and the notebook margin 56 px of a 390 px screen. |
| Menu and cards | Text only, plain boxes with a small title. |
| Login | A form and nothing else. It does not say what the app is, and the demo accounts are only in the README. |

Forces that shaped the design:
- **The look is an asset.** It does not resemble a template. The owner wants to keep the notebook and the buttons, improve the details of the components, and replace the purple.
- **Colors already mean something.** Green is done, red is act now. The main color stands beside both in the chart.
- **Little time.** The live demo comes right after this feature.
- **No API change is needed.** Every value to show is already sent.

## Options considered

### Option 1: Polish Registre in place

New color values, a few shared components, then every page.

**Pros**: keeps what makes the app recognisable; most changes happen in one stylesheet and a few components; each slice can be shipped alone.
**Cons**: hand written CSS stays ours to maintain; every page must be checked again.

### Option 2: A new look

A new design system applied to all pages.

**Pros**: total freedom; a chance to rethink every screen.
**Cons**: throws away an identity that works; the most work, with the demo waiting.

### Option 3: Adopt a component library (shadcn/ui or similar)

Replace buttons, cards, tables and dialogs with ready made ones, then restyle them.

**Pros**: accessible parts already written; well known by other developers.
**Cons**: the app uses native dialogs and simple tables, which work; restyling a library to look like paper costs more than changing our few classes; new dependencies for no new function.

## Rationale

Option 1 fits what was found: the problems are in details (columns, phone order, plain cards), not in the direction. Option 2 would delay the demo to replace something the owner likes. Option 3 solves a problem this app does not have.

**Ballpoint blue.** Four colors were compared on the real screens. The numbers are the distance from the green and from the red of the chart, for normal vision and the two common forms of color blindness; higher is easier to tell apart.

| Color | From green | From red | Verdict |
|---|---|---|---|
| Purple (today) | 29, 24, 26 | 31, 30, 30 | the reference |
| **Ballpoint blue** `#2b4fc2` | 25, 23, 24 | 32, 29, 26 | as clear as today, and the ink of a real notebook beside its red margin |
| Highlighter yellow | 43, 43, 37 | 42, 38, 46 | boldest, but yellow cannot carry text (1.4 to 1), so it needs a second color |
| Night ink | 22, 20, 22 | 28, 26, 15 | links and "En cours" almost merge with normal text |
| Petrol | 11, 10, 10 | 26, 17, 14 | too close to the green |

**What similar products do.** Linear softened its separators and dimmed its side menu so that the content comes first. Freshdesk shows requester, agent, status, priority and an SLA indicator in each row. Zendesk's guidelines use horizontal lines only and align text to the top. An article on mobile tables reports that people struggle past about six columns. These gave the six columns, the thin lines and the deadline in words.

**Two line rows, not one line.** One line rows show more tickets but hide the company, the category and the creation date. With 8 tickets per page, height is not the problem; width was.

**Index cards, not folder tabs.** Tabs have more character but become busy on the ticket page, where six cards stack up.

**The open register for the login.** Three ideas were drawn, then compared with nine real login pages. The split page (form on one side, picture on the other) is used by the three customer support tools Help Scout, Gorgias and Crisp. Stripe puts a calm form on a strong background, close to our "notebook cover" idea. Front, Intercom, HubSpot and Basecamp use a plain form, fine for people who already know the product, which visitors do not. The register keeps the split layout, explains the app, and looks like nobody else's. Three changes came from that comparison: a quieter left page, the cursor ready in the first field, and the pen.

**One table that changes shape.** A second list for phones would be simpler to style, but every row would exist twice in the page, and each later change would have to be made twice. The limit follows the width of the table's frame, not of the screen, because the side menu takes 220 px from 768 px up: a small laptop or tablet has less room than its screen suggests.

Decided with the engineer: keep the notebook and the buttons; ballpoint blue; two line table; index cards; menu icons; the phone version; status first on the phone ticket page; the whole row clickable; the open register with the three changes; two demo buttons; the pagination as drawn; the three items taken from Small fixes; the HTML design file deleted.

Decided without a question (runner up in brackets):
- "de 11 h" after the stamp (the drawing said "depuis 11 h", which in French also means "since 11 o'clock").
- On the phone, a logout icon beside the initials (a small account menu: one more thing to open for one action).
- A link stretched over the row (a click handler on the row: it breaks Ctrl click, middle click and the keyboard unless each is rebuilt).
- On a computer, "Assignation" moves above "Demandeur" (keep today's order: the phone order would need the blocks twice).
- `VITE_DEMO_LOGIN` is off when missing (on when missing: a real installation could show demo accounts by mistake).
- Demo accounts as constants in the client (an API route that signs in without a password: a new way in to protect).
- The warning covers the ticket form only (also the customer form: four short fields, little to lose).
- No timer to refresh the durations (one per minute: more code for a small gain).
- The session length sentence leaves the login page (keep it: it adds text where the form should stay calm).
- Icon paths copied into `Icons.tsx`, as today (an icon package: a dependency for about twenty shapes).
