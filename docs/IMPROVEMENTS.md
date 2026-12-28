# Improvement backlog

Ideas noted while reviewing the code, to check later. Each item: what was missing when it was noted, then the idea. A ticked item is done.

Frontend reviewed so far; backend items will be added during the server review.

## Code quality

- [x] **No lint, no tests in the client.** `client/package.json` only runs `tsc`. Add ESLint (with the React Hooks rules) and Vitest + Testing Library for the key flows (login, ticket form, status rules).
- [x] **No tests in the server.** Start with the pure helpers (`sla.ts`, `transitions.ts`), then the service rules and `guardedWrite` (409 on concurrent changes) against a test database.
- [ ] **Business rules copied from the API.** `client/src/lib/ticketRules.ts`, `SLA_HOURS` in `client/src/lib/format.ts` and the Zod limits all repeat server logic and can drift from it. Move shared schemas and rules to a shared package (`packages/shared`) imported by both client and server.
- [ ] **Hand-written API types.** `client/src/types.ts` must be kept in sync with the server by hand. Generate the types from the server's OpenAPI file, or parse responses with Zod so a changed field fails loudly.

## Data and real time

- [ ] **Other users' changes are not shown.** `refetchOnWindowFocus: false` plus a 30 s `staleTime` (`client/src/lib/queryClient.ts`): someone who stays on a page never sees colleagues' changes. Options, simplest first: refetch on window focus, `refetchInterval` polling on lists and the dashboard, then server push (SSE) that triggers `invalidateQueries`.
- [ ] **No retry.** `retry: false`: one network hiccup immediately shows an error state. Allow 1–2 retries for queries.
- [ ] **No optimistic updates.** Every click waits for the server. Good first candidate: adding a comment (update the cache before the response, roll back on error).
- [ ] **Requests are not cancelled.** TanStack Query passes `signal` to every `queryFn`; forward it to Axios so leaving a page or changing a filter cancels the old request.

## Auth and session

- [ ] **Abrupt session end.** After 8 h the session ends, possibly while the user is writing. Options: refresh token, a session that extends while the user is active, or a warning before expiry.
- [ ] **Logout does not revoke the session.** The JWT lives only in the cookie; logout clears the cookie, but a copied token stays valid until it expires (8 h), and an admin cannot end a user's sessions. The role is also stored in the token, so a downgraded or deleted user keeps their access until expiry. Add server-side revocation: a `sessions` table, or a `tokenVersion` on the user checked by `authenticate`.
- [ ] **No role-based routes.** Protection is only "logged in or not". If admin-only pages are added, add an `AdminRoute` gate nested inside `ProtectedRoute`.
- [ ] **No admin area.** No user management screen.
- Rule to keep: the Axios interceptor treats every 401 as "session invalid" and logs the user out. Keep 401 for session problems only; use 400/403 for anything else.

## Business rules

- [ ] **SLA counts nights and weekends.** `computeDueAt` adds calendar hours: a low-priority ticket created Friday evening is due Monday evening, counting the whole weekend. Real helpdesks count business hours (working days and opening hours).
- [ ] **Nobody is warned before a deadline.** Late tickets are only visible by opening the app. Add notifications (email, or in-app) when a ticket gets close to its `dueAt` or becomes overdue.

## Errors

- [x] **A 500 cannot be traced.** "Erreur interne du serveur." gives support nothing to look up. Add a request ID to the server log and the error response, and show it to the user ("réf. a1b2c3").
- [ ] **A timeout is reported as a network problem.** After 10 s Axios gets no response, so `getErrorMessage` says "Vérifiez votre réseau" even when the server is just slow. Detect the timeout and say so.
- [ ] **Messages are tied to French.** The client shows the server's text. Map the error `code` (`TICKET_CLOSED`, `TICKET_MODIFIED`…) to client messages, server text as fallback. Also needed for any i18n.
- [ ] **One technical message.** "Route introuvable : GET /x" (`server/src/middlewares/error.ts`). Only reachable through a coding mistake, but could be made generic.
- [x] **No error boundary.** A render crash blanks the whole app. Add one around the routes.

## Forms

- [ ] **Unchanged edits can be submitted.** Disable "Enregistrer" in `TicketSheet` until `formState.isDirty`.
- [ ] **Unsaved changes are lost silently.** Esc or ✕ closes `TicketSheet` without warning.
- [ ] **No character counters** for the title (150) and description (5000) limits.

## UI

- [ ] **Pagination shows every page number** (`client/src/components/Pagination.tsx`). With 50 pages that is 50 buttons. Truncate: 1 … 4 5 6 … 50.
- [ ] **Hard-coded text.** All UI text is French with no i18n layer; "8 heures" on the login page is hard-coded too.
- [ ] **Page out of range shows the wrong empty state.** `/tickets?page=99` with no filters returns no rows, so `TicketsPage` says "Aucun ticket pour l'instant" although tickets exist. Detect `page > totalPages` and offer a link back to page 1.
- [ ] **Each search adds a history entry.** Every settled search writes the URL with a new history entry, so Back steps through partial searches ("pri", "printer"). Write the search with `{ replace: true }`.

## Small points

- [ ] The dashboard's "Tickets récents" relies on the API's default sort; pass the sort explicitly.
- [ ] `useUpdateTicket('')` is instantiated in create mode in `TicketSheet` (harmless, but could be avoided).
