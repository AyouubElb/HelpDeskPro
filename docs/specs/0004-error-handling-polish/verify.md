# Verify: Error handling polish · spec 0004 · updated 2026-12-24
_Steps derived from spec 0004 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## Request id on the server (verified 2026-12-24)
Code covered: server/src/middlewares/request-id.ts, server/src/middlewares/error.ts, server/src/app.ts, server/src/types/express.d.ts
- [x] Real `app`: `GET /api/docs.json` (with `X-Request-Id: injected`), `GET /api/nope`, `POST /api/auth/login` with body `{bad` → 200, 404, 400, each with a UUID v4 `X-Request-Id`; `injected` never echoed → AC-1
- [x] 404 and malformed JSON 400 bodies have no `requestId` → AC-2
- [x] App built from `requestId` + `errorHandler` with a route throwing `Error('secret SQL text')` → 500 body is exactly `{ error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur.", requestId } }`, `requestId` equal to the header, no error text → AC-2
- [x] Same request `GET /boom?x=1` → `console.error` called with `[<id>] GET /boom?x=1` and the error → AC-3
- [x] `npm run format`, `typecheck`, `lint` in `server/` → green
- [x] `npm run dev` in `server/`, open the client → every morgan line starts with `[<uuid>]` → AC-3
- [x] DevTools Network → any API response, success or error, shows `X-Request-Id` → AC-1

## Reference on screen (built 2026-12-24)
Code covered: client/src/lib/api/client.ts, client/src/types.ts, client/src/components/PageStates.tsx, client/src/auth/ProtectedRoute.tsx, client/src/pages/DashboardPage.tsx, client/src/pages/TicketsPage.tsx, client/src/pages/TicketPage.tsx
- [x] `npm run format`, `typecheck`, `lint`, `test` (32/32) in `client/` → green
- [x] Log in, stop Postgres (`pg_ctl stop`), open `/tickets` → page box "Cette page n’a pas pu s’afficher" with "Erreur interne du serveur. (réf. <8 chars>)" and "Réessayer" → AC-4, AC-8
- [x] Search the server output for those 8 characters → finds the morgan line and the crash line of that request → AC-3
- [x] With the list loaded, stop Postgres, then change a ticket status → toast "Erreur interne du serveur. (réf. <8 chars>)" → AC-4
- [x] Postgres running, comment on a closed ticket → message without "(réf." → AC-4
- [x] Reload with Postgres stopped → `ProtectedRoute` shows the page box with the reference, full page → AC-8

## Crash screens (verified 2026-12-24)
Code covered: client/src/components/ErrorBoundaries.tsx, client/src/components/AppLayout.tsx, client/src/main.tsx, client/package.json
- [x] jsdom: a throwing route inside `PageBoundary` → alert "Cette page a rencontré une erreur." and "Recharger la page"; a link outside the boundary still works; clicking it renders the next route and clears the alert → AC-9
- [x] jsdom: a throwing child inside `AppBoundary` with no router → same alert → AC-10
- [x] Browser: temporary `throw` in `TicketsPage` → recovery screen in the main area, menu visible; click "Tableau de bord" → dashboard renders; "Recharger la page" reloads → AC-9
- [x] Browser: temporary `throw` in `AppLayout` → full page recovery screen, no blank page; the error shows in the browser console only → AC-10

## Contract docs (verified 2026-12-24)
Code covered: server/src/docs/openapi.ts, client/src/types.ts
- [x] `GET /api/docs.json` → `components.headers.RequestId` is a uuid string; `Error.error.requestId` is a uuid; `/tickets` GET 200 has the `X-Request-Id` header → AC-11
- [x] `ApiErrorBody.error.requestId?: string` compiles in `client/` → AC-11
- [x] `/api/docs` in the browser → the `Error` schema shows `requestId`, a response shows the `X-Request-Id` header → AC-11

## Value sourcing
- [x] Request id: `randomUUID()` in `requestId`, stored on `req.id` → header, 500 body and crash line read the same `req.id` (server throwaway test: body equals header, log prefix equals header)
- [x] morgan id: token `:id` reads `req.id` → the morgan line id equals the response header of that request (DevTools vs terminal)
- [x] Reference on screen: `requestId.slice(0, 8)` → the 8 characters are the start of the `X-Request-Id` in DevTools
- [x] Error text: a 409 shows the server message as is; a 500 adds the reference
- [x] Page box reason: each of the 4 callers passes its own query error (dashboard, list, ticket, session)
- [x] Boundary reset: `useLocation().key` → clicking the menu link of the current page also clears the crash screen

## Automated tests already in the repo
- None for this feature yet. The existing 32 client tests and the server unit tests still pass, so nothing old broke.

## Still for /test to lock
- Server `src/middlewares/error.test.ts` (no database): the three server cases above (header on 200, 404 and malformed JSON 400; incoming id ignored; 500 body equals header; `console.error` prefix; `AppError` 409 without `requestId`) → AC-1, AC-2, AC-3
- Client `src/lib/api/client.test.ts`: 500 with `requestId` gets "(réf. <8 chars>)"; 409 keeps its message → AC-4
- Client page test (MSW): list page answering 500 with `requestId` shows the page box with the reference → AC-4, AC-8
- Client boundary tests: the two jsdom cases above → AC-9, AC-10

## Acceptance-criteria coverage
- AC-1: server throwaway (done), DevTools step · AC-2: server throwaway (done) · AC-3: server throwaway (crash line, done), morgan and search steps · AC-4: Postgres stopped steps, 409 step · AC-5 to AC-7: dropped · AC-8: page box steps · AC-9: jsdom (done), browser step · AC-10: jsdom (done), browser step · AC-11: docs.json (done), Swagger step
