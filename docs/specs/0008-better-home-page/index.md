# 0008. Better home page: what to do now, per role

**Date**: 2026-12-28
**Status**: In Progress

## Summary

The "Tableau de bord" page now starts with the work to do. An agent sees their own tickets, the admin sees the whole team's: number tiles, the 5 most urgent tickets, and a chart of tickets created and resolved over 7 or 30 days, with the late ones in red. The admin also sees how many tickets each agent has, to choose who gets the next one. It needs no new table and no new library: the API computes everything from the dates tickets already store.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As an agent, I want to see my own urgent tickets first, so that I know what to work on now.
- As the admin, I want to see who has the most work, so that I give the next ticket to the right agent.
- As the admin, I want to see tickets created, resolved and resolved late, so that I know if the team keeps up and respects its deadlines.

**Acceptance criteria**:
- **AC-1**: Tiles by role. The admin sees "Ouverts", "En cours", "En retard" and "Non assignés", counted on all tickets. An agent sees "Ouverts", "En cours" and "En retard", counted only on the tickets assigned to them.
- **AC-2**: Tile links. "Ouverts" and "En cours" open the Tickets page with that status, and for an agent also with their own name in the agent filter. "En retard" and "Non assignés" are plain numbers. The Tickets page does not change.
- **AC-3**: "À traiter en priorité" lists at most 5 open or in progress tickets, closest deadline first, so late ones come on top. The admin's list covers the whole team, unassigned tickets included. An agent's list has only their own. Each row links to its ticket and shows the priority, the deadline, the late stamp when it is late, and for the admin the agent or "Non assigné".
- **AC-4**: "Charge par agent" (admin only) lists every agent, also those with no ticket, with their number of active and late tickets, most active first. The name opens the Tickets page filtered by that agent.
- **AC-5**: The API never sends the workload or the "Non assignés" count to an agent. It decides from the session, and no request parameter can ask for another person's numbers.
- **AC-6**: Chart. Each day has two bars: tickets created, and tickets resolved. The second is split into green (resolved by the deadline) and red on top (resolved after it), so a ticket counts once. The admin's chart covers all tickets, an agent's only those assigned to them now.
- **AC-7**: Period. Two buttons, "7 jours" (default) and "30 jours", both ending today. The choice lives in the URL (`/?days=30`). An unknown value in the page URL means 7 days. The API answers 400 to anything other than 7 or 30.
- **AC-8**: A day runs from midnight to midnight in Morocco (`Africa/Casablanca`), wherever the server or the visitor is.
- **AC-9**: A reopened ticket leaves the chart's resolved bar, and comes back on the day it is resolved again.
- **AC-10**: The numbers can be read without the colors or a mouse: a legend names the three colors, and "Voir les chiffres" opens a table with one row per day. Pointing at or tapping a day shows its numbers.
- **AC-11**: States. No urgent ticket: "Aucun ticket à traiter.". Nothing created or resolved in the period: "Aucun ticket créé ou résolu sur cette période.". If the chart fails to load, only its card shows the error and "Réessayer". If the rest fails, the page shows its error box as today.
- **AC-12**: Creating, editing, assigning, moving or deleting a ticket refreshes the whole home page, chart included.
- **AC-13**: "Tickets au total", "Top 5 des agents" and "Tickets récents" are gone from the page, and `total` and `topAgents` from the API.
- **AC-14**: Contract. The OpenAPI document describes both routes, and the client `src/types.ts` mirrors them.

**Out of scope**: new filters on the Tickets page, a live refresh when a colleague changes a ticket (feature 16), notifications, reports by category or over longer periods, a page each user can arrange.

## Decision

**Chosen option**: Option 1: One role aware stats route, plus a chart route

`GET /api/dashboard/stats` answers for the signed in user (their tickets for an agent, all tickets plus the team block for the admin), and a new `GET /api/dashboard/chart` returns the days of the chart, drawn by our own component.

**Implementation skills**: `prisma-client-api` (`prisma/skills`, `.claude/skills/prisma-client-api/`) · `vitest-unit-testing` (`perdolique/workflow`, `.claude/skills/vitest-unit-testing/`) · `msw` (`anivar/msw-skill`, `.claude/skills/msw/`)

## Feature design

**Data model sketch**: no change, no migration. The page reads `tickets.status`, `priority`, `due_at`, `resolved_at`, `created_at`, `assigned_to` and `users.name`, `role`.

**API surface** (no new error code):

| Endpoint | Method | Key inputs | Key outputs | Auth | Key errors |
|---|---|---|---|---|---|
| `/api/dashboard/stats` | GET | none | `open`, `inProgress`, `overdue`, `urgent[]`, and for the admin only `team` | staff | 401 |
| `/api/dashboard/chart` | GET | `days`: `7` or `30`, 7 by default | `{ data: ChartDay[] }`, one entry per day, oldest first, empty days included | staff | 400 `VALIDATION_ERROR`, 401 |

```ts
interface DashboardStats {
  open: number;
  inProgress: number;
  overdue: number;
  urgent: { id; title; status; priority; dueAt; slaStatus; assignedTo: UserRef | null }[]; // 5 at most
  team?: { unassigned: number; workload: { id; name; active: number; overdue: number }[] }; // admin only
}
interface ChartDay { date: string; created: number; onTime: number; late: number } // date: 'YYYY-MM-DD'
```

For an agent the `team` key is absent, not empty.

**Server design** (`src/modules/dashboard/`):
- The controller passes `currentUser(req)` to both service functions, and parses `days` with a new `dashboard.schemas.ts`.
- One small function gives the base filter: `{}` for the admin, `{ assignedToId: user.id }` for an agent. Every query of both routes starts from it.
- "Active" is `ACTIVE_STATUSES`. "Late now" is active with `dueAt` before now, the same rule as `getSlaStatus`. Take `now` once per request.
- `urgent`: active tickets ordered by `dueAt`, then `id`, 5 rows, with `slaStatus` from `getSlaStatus`.
- `team`: read only when the role is admin. Start from the list of agents, so those with no ticket appear with 0. Order: `active` descending, then `overdue` descending, then name.
- Chart: read `createdAt`, `resolvedAt` and `dueAt` of the tickets created or resolved in the last `days + 1` times 24 hours, then count them per day in TypeScript, in a pure function that takes the tickets, `days` and `now`. Late means `resolvedAt` after `dueAt`.
- Day keys: `Intl.DateTimeFormat` with `timeZone: 'Africa/Casablanca'` turns a date into `YYYY-MM-DD`. Build the list of days by going back from today's key with calendar arithmetic (`Date.UTC`), then ignore dates outside the list. The extra day read above makes sure the first day is complete.

**Client surface**:
- `DashboardPage`: tiles, then "À traiter en priorité" beside "Charge par agent" for the admin, with the chart below on the full width. For an agent the chart takes the place beside the list. On a phone everything stacks in this order. The page shows the team blocks when `team` is there.
- `TicketsChart.tsx` (new): the bars are colored boxes with a height in percent. Created uses `main`, on time `green`, late `red`, with a 2 px gap between green and red. The scale goes from 0 to the smallest even number that is at least 4 and at least the highest bar, with a line at 0, half and top. With 30 days, one date label in seven.
- The tooltip shows the full date and the three numbers. The bars are hidden from screen readers (`aria-hidden`), which use the "Voir les chiffres" table, a native `<details>`.
- `days` is read from the URL with an allow list, and removed from it for 7 days. While another period loads, the previous chart stays on screen.
- Dates of the chart: format `YYYY-MM-DD` in UTC, so the visitor's time zone cannot shift the day.
- `staff.api.ts` and `useStaff.ts`: a `chart(days)` call and a `useDashboardChart(days)` hook. `dashboardKeys` gets an `all` prefix, and the ticket mutations invalidate it instead of `stats`.

**Value sourcing**:

| Action | Value produced / displayed | Source |
|---|---|---|
| Both routes | whose tickets are counted | role and id in the session |
| Tiles | open, in progress | count on `tickets.status` |
| Tiles, workload | late | active status and `due_at` before now |
| Tiles | unassigned | active tickets where `assigned_to` is null |
| Tile links (agent) | the agent's id | signed in user (`useCurrentUser`) |
| Urgent list | late stamp | `slaStatus`, from `getSlaStatus` |
| Workload | agents and names | `users` with the role `agent` |
| Chart | period | `days` in the page URL |
| Chart | created | `tickets.created_at` |
| Chart | on time, late | `tickets.resolved_at` compared with `due_at` |
| Chart | which day | `Africa/Casablanca`, a constant in the server |
| Chart | tickets of an agent | `assigned_to` today |

**Key invariants**:
- An agent's response never contains another agent's numbers.
- `onTime + late` is the number of tickets resolved that day and still resolved or closed now.
- The chart always has exactly `days` entries, the last one being today in Morocco.
- Days are never grouped in SQL: a local database in another time zone stores dates that only Prisma reads back correctly.

**Security model**:
- Both routes need a session (`authenticate`, as today). The role comes from the session, never from the request.
- This limits the home page only. Agents can still read every ticket on the Tickets page, a rule this feature does not change.
- No regulated data is involved.

**Configuration required**: none. No new environment variable and no new dependency.

**Critical test scenarios**:
- Admin and agent, same data: the admin's counts cover all tickets and include `team`; the agent's cover only their own and have no `team` key, verifies **AC-1**, **AC-5**.
- Urgent order: a late ticket comes before one due soon, resolved and closed ones never appear, and a sixth is left out, verifies **AC-3**.
- Workload: an agent with no ticket appears with 0, verifies **AC-4**.
- Chart, day limit: a ticket created at 23:30 UTC on Sunday counts on Monday in Morocco (UTC+1), verifies **AC-8**.
- Chart, resolved: one ticket on time and one late on the same day give `onTime: 1, late: 1`; resolved exactly at the deadline is on time, verifies **AC-6**.
- Reopened: resolve then reopen gives 0 resolved, verifies **AC-9**.
- Period: `days=30` gives 30 entries; `days=12` gives 400, while `/?days=12` on the page shows 7 days, verifies **AC-7**.
- Failure: the chart route fails and the tiles stay on screen, verifies **AC-11**.

**Demo numbers**, right after `npm run db:seed`:

| | Ouverts | En cours | En retard | Non assignés | Urgent list |
|---|---|---|---|---|---|
| Admin (Nadia) | 3 | 2 | 2 | 2 | 5 tickets, "Factures de septembre…" first |
| Youssef | 1 | 1 | 1 | not shown | 2 tickets, "Impossible de se connecter…" first |
| Sara | 0 | 1 | 0 | not shown | 1 ticket, "Imprimante réseau…" |

Workload: Youssef 2 active and 1 late, Sara 1 active and 0 late. The admin's 30 day chart totals 10 created, 3 on time and 2 late.

## Build plan

Tracer Bullet: each slice goes from the database to the screen and works on its own.

**Slice 1: what to do now**
1. [x] API: the stats route answers by role with `open`, `inProgress`, `overdue` and `urgent`; `total` and `topAgents` are removed, satisfies **AC-1**, **AC-3**, **AC-5**, **AC-13**.
2. [x] Client: types, the tiles with their links, "À traiter en priorité" with its empty message. The default MSW answer in `src/test/server.ts` follows, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-11**, **AC-13**.

**Slice 2: the admin's team**
3. [x] API: `team` with the unassigned count and the workload, only for the admin, satisfies **AC-1**, **AC-4**, **AC-5**.
4. [x] Client: the "Non assignés" tile and "Charge par agent", satisfies **AC-1**, **AC-4**.

**Slice 3: the chart**
5. [x] API: the pure function that counts per day, then the chart route, satisfies **AC-6**, **AC-7**, **AC-8**, **AC-9**.
6. [x] Client: `TicketsChart`, the period buttons in the URL, tooltip, legend, table, empty and error states, refresh after a ticket change, satisfies **AC-6**, **AC-7**, **AC-10**, **AC-11**, **AC-12**.
7. [x] OpenAPI for both routes, satisfies **AC-14**.

Update the OpenAPI schema of the stats route in slices 1 and 2 too, so the document is never wrong between slices.

## Consequences

**Positive**:
- The first screen says what to do, for each role.
- The admin sees at a glance who can take the next ticket.
- The chart shows if the team keeps up, and if it is on time.

**Negative / tradeoffs**:
- "En retard" and "Non assignés" cannot be clicked. To see all 12 late tickets when there are more than 5, staff must look through the list. This was chosen to keep the Tickets page as it is.
- A name in "Charge par agent" opens all of that agent's tickets, finished ones too, so the list can be longer than the number shown.
- When a ticket moves to another agent, its past days move with it on the agents' charts.
- Resolved bars can shrink later, when a ticket is reopened or deleted.
- Each visit runs more counts than today, in the same number of requests (two). Fine at this size; no cache is needed.
- We maintain the chart code ourselves. If more charts come, look at a library again.

**Neutral**:
- On the hosted demo, the 7 day chart is empty about a week after the data was loaded, and the 30 day one after about a month. `npm run db:seed:hosted` fills them again.
- Features 10 to 12 will change how deadlines are computed. The page follows, since it only reads `due_at`.

## Follow-up

- [x] `docs/DESIGN-SYSTEM.md`: the home page blocks and the chart, with one exception to the color rule: red also means "resolved late" in the chart, while the stamp "Dépassé" stays gray.
- [x] `docs/CONCEPTION.md` (§7.7 and the route table) and the dashboard line of `README.md`.
- [x] `docs/IMPROVEMENTS.md`: the point about the sort of "Tickets récents" disappears with that block.
- [ ] `/sync`: server and client `AGENTS.md` (role aware stats, days counted in Morocco time and never in SQL, `dashboardKeys.all`).
