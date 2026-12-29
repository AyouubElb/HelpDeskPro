# Verify: Better home page · spec 0008 · updated 2026-12-29
_Steps derived from spec 0008 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

A ticked box was run and seen passing on the date of its section.

## What to do now (verified 2026-12-29)
Code covered: server/src/modules/dashboard/dashboard.controller.ts, server/src/modules/dashboard/dashboard.service.ts, server/src/docs/openapi.ts, client/src/types.ts, client/src/components/TicketBadges.tsx, client/src/pages/DashboardPage.tsx
- [x] `GET /api/dashboard/stats` as the admin → counts on all tickets; as an agent → only the tickets assigned to them → AC-1
- [x] The same route as an agent with `?assignedTo=<another agent>&role=admin` → still only their own numbers → AC-5
- [x] The same route without a session → 401 → AC-5
- [x] Six active tickets, one resolved and one closed → the 5 closest deadlines, late ones first; never the finished ones or the sixth → AC-3
- [x] The answer has no `total` and no `topAgents`, and matches the OpenAPI schema with no extra field → AC-13, AC-14
- [x] Demo data in the browser: Nadia 3, 2 and 2 with 5 urgent tickets, Youssef 1, 1 and 1 with 2, Sara 0, 1 and 0 with 1 → AC-1, AC-3
- [x] "Voir les tickets en cours" → the list has as many tickets as the tile, for each of the three → AC-2
- [x] "Ouverts" and "En cours" carry the agent's id for an agent, not for the admin; "En retard" has no link → AC-2
- [x] A row shows the priority, the deadline and the late stamp, and for the admin only the agent or "Non assigné" → AC-3
- [x] No urgent ticket → "Aucun ticket à traiter." → AC-11
- [x] At 375 px everything stacks and nothing overflows sideways → AC-3

## The admin's team (verified 2026-12-29)
Code covered: server/src/modules/dashboard/dashboard.service.ts, server/src/docs/openapi.ts, client/src/types.ts, client/src/pages/DashboardPage.tsx
- [x] `GET /api/dashboard/stats` as the admin → `team` with the active tickets that have no agent, and every agent with their active and late tickets; finished tickets do not count → AC-1, AC-4
- [x] The workload order → most active first, then most late, then by name; agents with no ticket come last with 0 → AC-4
- [x] The same route as an agent with `?role=admin` → no `team` key → AC-5
- [x] The `team` fields are exactly those of the OpenAPI document → AC-14
- [x] Demo data in the browser as Nadia: "Non assignés" 2, Youssef 2 active and 1 late, Sara 1 and 0 → AC-1, AC-4
- [x] As Youssef and as Sara → no "Non assignés" tile, no "Charge par agent", no `team` in the answer → AC-1, AC-5
- [x] "Youssef" in "Charge par agent" → the Tickets page with only his tickets, finished ones too → AC-4
- [x] At 375 px the blocks stack, the page does not overflow and the workload table is not cut → AC-4

## The chart (verified 2026-12-29)
Code covered: server/src/modules/dashboard/, server/src/docs/openapi.ts, client/src/components/TicketsChart.tsx, client/src/pages/DashboardPage.tsx, client/src/lib/hooks/useStaff.ts, client/src/lib/hooks/useTickets.ts, client/src/lib/format.ts, client/src/index.css
- [x] `GET /api/dashboard/chart` as the admin → counts all tickets; as an agent with `?role=admin&assignedTo=<another agent>` → only their own → AC-5, AC-6
- [x] One ticket resolved on time and one late on the same day → one in `onTime`, one in `late`; resolved exactly at the deadline → on time → AC-6
- [x] No `days` → 7 entries; `days=30` → 30 entries; `12`, `7.5`, `abc` and an empty value → 400; no session → 401 → AC-7
- [x] A ticket created at 23:30 UTC on Sunday 5 July 2026 (Morocco at UTC+1) → counted on Monday; at 23:30 UTC on 27 December 2026 (Morocco back on GMT since 20 September 2026) → counted on the 27th → AC-8
- [x] 30 days across the time change of 20 September 2026 → 30 different days, none missing → AC-8
- [x] Resolve, reopen, then resolve again → 1, 0, then 1 in today's numbers, on the page without a reload → AC-9, AC-12
- [x] Create then delete a ticket as the admin → "Créés" goes up, then back down → AC-12
- [x] Demo data over 30 days (created, on time, late): Nadia 10, 3 and 2; Youssef 5, 3 and 0; Sara 3, 0 and 2 → AC-6
- [x] "30 jours" → `/?days=30`, kept after a reload; "7 jours" → `/`; `/?days=12` → 7 days; the old chart stays while the other period loads → AC-7
- [x] Pointing at or tapping a day → its date and three numbers; "Voir les chiffres" opens with the keyboard, one row per day, newest first → AC-10
- [x] Nothing in the period → "Aucun ticket créé ou résolu sur cette période."; the chart request fails → only its card shows the error, and "Réessayer" loads it → AC-11
- [x] At 375 px, with 7 and 30 days and with the table open → nothing overflows sideways → AC-6, AC-10
- [x] The fields of a day are exactly those of the OpenAPI document → AC-14

## Automated tests already in the repo
- client/src/pages/DashboardPage.test.tsx: the page error box when the stats fail → AC-11

## Still for /test to lock
- The stats by role, the order and limit of the urgent list, the ignored parameters → AC-1, AC-3, AC-5
- The tile links by role, the rows of the urgent list, the empty message → AC-2, AC-3, AC-11
- The `team` block by role, the order of the workload, an agent with no ticket → AC-1, AC-4, AC-5
- The "Non assignés" tile and "Charge par agent": shown for the admin with their links, absent for an agent → AC-1, AC-4
- `countPerDay`: the day limits in Morocco with a date before and one after 20 September 2026, on time, late, exactly at the deadline, reopened, outside the period → AC-6, AC-8, AC-9
- The chart route by role, the two periods, the 400 and the 401 → AC-5, AC-6, AC-7
- The period in the URL, the table and its order, the tooltip, the empty and error states → AC-7, AC-10, AC-11
- The chart refreshed after a ticket change → AC-12
