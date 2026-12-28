# Verify: Activity history · spec 0006 · updated 2026-12-28
_Steps derived from spec 0006 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

A ticked box was run and seen passing on the date of its section.

## Recording the changes (verified 2026-12-28)
Code covered: server/prisma/schema.prisma, server/prisma/migrations/20261227151455_activity_history/migration.sql, server/src/modules/activity/, server/src/modules/tickets/tickets.service.ts
- [x] SQL, rolled back: no author, no ticket, a `created` entry with changes, another entry without changes, and deleting an author are all refused; deleting a ticket deletes its entries → AC-1
- [x] Create, edit, change the status, assign → one entry each, author is the signed in user; a comment adds none → AC-3
- [x] One save with a new title and priority → one entry with title, priority and deadline; the new deadline is the creation date plus the hours of the new priority → AC-3, AC-4
- [x] Remove the agent of a ticket "En cours" → one entry with the agent and the status back to "Ouvert" → AC-4
- [x] Change the requester, then rename and delete the old one → the entry still shows the old name → AC-5
- [x] Make the entry fail → 500 and the ticket is unchanged; a refused change (400, 403, 404, 409) writes no entry → AC-6
- [x] Two admins assign different agents at once → one 200, one 409 `TICKET_MODIFIED`, one entry → AC-3, AC-6
- [x] Save the same values, assign the same agent → 200, no entry, same `updatedAt`; an unrelated agent still gets 403 → AC-7
- [x] An agent reads the history of a ticket assigned to someone else → 200 → AC-8

## Timeline on the ticket page (verified 2026-12-28)
Code covered: client/src/components/ActivityPanel.tsx, client/src/lib/activity.ts, client/src/lib/format.ts
- [x] Each sentence and each field label of *Texts on screen*; no agent reads "Non assigné"; "Voir" unfolds the description before and after with its line breaks → AC-11
- [x] Browser in another time zone: the date of an entry and a "Échéance" change follow the browser → AC-11
- [x] After an edit and after an assignment, the open tab shows the new entry without a reload → AC-12

## Tab and page in the URL (verified 2026-12-28)
Code covered: client/src/pages/TicketPage.tsx, client/src/components/ActivityPanel.tsx, client/src/components/Pagination.tsx, client/src/lib/hooks/useListParams.ts
- [x] Ticket opened without a tab → "Commentaires", and the history is not requested → AC-9
- [x] A typed comment is still there after a visit to "Activité" → AC-9
- [x] `?tab=activity&page=2` → opens page 2 of the history; `?tab=banana` → "Commentaires" → AC-10
- [x] Changing tab goes back to page 1; the Back button returns to the previous page, then the previous tab → AC-10
- [x] Page past the end → "Aucune activité sur cette page.", and the button opens page 1 → AC-12
- [x] First load fails → message and "Réessayer" in the tab, status button still usable, retry shows the list → AC-12
- [x] A refresh fails after a good load → the entries stay on screen → AC-12
- [x] Status change → the new entry appears without a reload → AC-12

## Demo data and Neon (verified 2026-12-28)
Code covered: server/prisma/seed.ts, server/prisma/migrations/20261227151455_activity_history/migration.sql
- [x] Seed on the e2e database: 43 entries, the 10 final tickets are the same as with the previous seed, every history starts with its creation, follows the API rules and ends in the current state, 11 entries on "Export CSV des commandes vide" → AC-13
- [x] Neon migrated without a reset: each of the 10 existing tickets got one `created` entry with its creator and date → AC-2
- [x] Neon seeded: the same checks pass there → AC-13

## Contract (verified 2026-12-28)
Code covered: server/src/docs/openapi.ts, server/src/modules/activity/
- [x] Real answers for the 10 seeded tickets match `ActivityPage`; an unknown field, an unknown status and a wrong value type do not → AC-14
- [x] No session 401, `pageSize=101` 400, unknown ticket 404 → AC-8, AC-14
- [x] `client/src/types.ts` matches the `Activity` schema → AC-14

## Automated tests already in the repo (2026-12-28)
- `server/src/modules/activity/activity.int.test.ts`: entries, kept names, nothing changed, refusals, read route, database rules → AC-1, AC-3 to AC-8
- `server/src/modules/tickets/tickets.race.int.test.ts`: two assignments at once, a stale status, a failed entry undoes the change → AC-3, AC-6
- `client/src/lib/activity.test.ts`: sentences, old and new values → AC-11
- `client/src/pages/TicketPage.test.tsx`: tabs, link, typed comment, timeline, refresh, loading, failure, past the end → AC-9 to AC-12
- `client/e2e/tickets.spec.ts`: a status change read in the history, reload and Back button → AC-3, AC-9 to AC-12

## Checked by hand only
- The first entry given to existing tickets by the migration → AC-2
- The content of the seeded histories → AC-13
- The OpenAPI schema and `client/src/types.ts` against real answers → AC-14

## Acceptance criteria coverage
- AC-1, AC-3 to AC-7: Recording the changes · AC-2, AC-13: Demo data and Neon · AC-8: Recording the changes, Contract · AC-9, AC-10: Tab and page in the URL · AC-11: Timeline · AC-12: Timeline, Tab and page in the URL · AC-14: Contract
