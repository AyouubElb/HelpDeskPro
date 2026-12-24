# 0004. Error handling polish: request ids, honest client messages, crash screens

**Date**: 2026-12-23
**Status**: In Progress

## Summary

Every API request gets a random id. The server sends it back in a header, writes it in its log lines, and on a 500 also puts it in the error body, so the user sees "Erreur interne du serveur. (réf. a1b2c3d4)" and you find the matching log line by searching those 8 characters. A crash while React draws a page shows a recovery screen instead of a blank page. Everything else keeps working as today: the server's French messages stay the text the user reads.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As an agent, I want a crash to give me a short reference, so that I can report it and the admin finds the cause.
- As the developer, I want each log line to carry the request id, so that one search connects a screenshot to its stack trace.
- As a user, I want a page that crashes to keep the menu and offer a reload, so that I am never stuck on a white screen.

**Acceptance criteria**:
- **AC-1**: Request id. Every API response, success or error (including the unknown route 404 and malformed JSON 400), carries an `X-Request-Id` header holding a UUID v4 the server generated for that request. An `X-Request-Id` sent by the caller is ignored and never echoed.
- **AC-2**: 500 body. An unexpected error returns 500 `{ error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur.", requestId } }`, where `requestId` equals the response's `X-Request-Id`. No other response puts `requestId` in its body. No stack trace, SQL or Prisma text ever appears in a body.
- **AC-3**: Logs. Outside tests, every morgan request line starts with `[<requestId>]`. An unexpected error logs one `console.error` line starting with `[<requestId>] <METHOD> <originalUrl>`, followed by the error and its stack. With Postgres stopped, loading a page shows a reference on screen, and searching the server output for those 8 characters finds both lines of that request.
- **AC-4**: Reference on screen. When the API answers 500 with a `requestId`, every surface showing an API error (toast, inline error, page error box) shows the server message followed by ` (réf. <first 8 characters of requestId>)`, e.g. "Erreur interne du serveur. (réf. a1b2c3d4)". Any other API error shows its server message unchanged.
- **AC-5 to AC-7**: Dropped on 2026-12-24 during the build (distinct timeout, no network and non JSON messages): rare cases, not worth the extra code. The existing fallback messages stay.
- **AC-8**: Page error box. `BrokenState` keeps its title "Cette page n’a pas pu s’afficher" and its "Réessayer" button; its second line becomes the reason from `getErrorMessage`. Every caller (`ProtectedRoute`, `DashboardPage`, `TicketsPage`, `TicketPage`) passes its query error.
- **AC-9**: Page crash. An error thrown while rendering a page inside `AppLayout` replaces only the main area with the recovery screen: title "Cette page a rencontré une erreur.", text "Rechargez la page. Si le problème continue, prévenez l’administrateur.", and a "Recharger la page" button that reloads the browser page. The menu stays visible and usable; navigating to any URL clears the error and renders the new page.
- **AC-10**: Safety net. An error thrown while rendering outside the page area (`AppLayout` itself, `LoginPage`, `ProtectedRoute`) shows the same recovery screen as a full page. No render error ever leaves a blank screen. Crashes are reported only to the browser console.
- **AC-11**: Contract docs. The OpenAPI `Error` schema documents the optional `requestId` (string, uuid, present only on 500), and every operation documents the `X-Request-Id` response header (or a shared header component referenced by them). The client `ApiErrorBody` type gains `requestId?: string`.

## Decision

**Chosen option**: Option 1: Fix in place on the current tools

Keep morgan and add a server generated request id to headers, logs and 500 bodies; teach `getErrorMessage` the reference; show the reason in `BrokenState`; catch render crashes with `react-error-boundary` around the page area and around the app.

## Feature design

**Data model**: no change.

**Interface surface**

| Surface | Change |
|---|---|
| All API responses | New header `X-Request-Id: <uuid v4>` |
| 500 response body | `{ error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur.", requestId: "<uuid>" } }` |
| Other error bodies | Unchanged (`requestId` absent) |
| Server log | morgan lines prefixed `[<id>] `; crash line `[<id>] <METHOD> <originalUrl>` then the error |
| `getErrorMessage(error)` | Rule order below |
| `BrokenState` | Props become `{ error: unknown; onRetry: () => void }` |
| New client components | `PageBoundary` (inside `AppLayout`, around `<Outlet />`), `AppBoundary` (in `main.tsx`, around `<App />`), one shared `CrashScreen` fallback |

**Server pieces**
- `src/middlewares/request-id.ts`: `req.id = randomUUID()` (from `node:crypto`), `res.setHeader('X-Request-Id', req.id)`, `next()`. Mounted first in `app.ts`.
- `src/types/express.d.ts`: add `id: string` to `Express.Request`, next to `user`.
- `app.ts`: `morgan.token('id', (req) => req.id)`; dev format `[:id] :method :url :status :response-time ms`; production format `[:id] ` followed by the `combined` format string. Morgan stays off in tests.
- `errorHandler`: uses `req`; the final branch logs `console.error(\`[${req.id}] ${req.method} ${req.originalUrl}\`, err)` and sends `requestId: req.id` in the 500 body. `sendError` accepts the extra field; AppError, ZodError and body parser branches are unchanged.

**`getErrorMessage` rule order** (first match wins)
1. Body has an `error.message`: that message, plus ` (réf. <8 chars>)` when `error.code` is `INTERNAL_ERROR` and `requestId` is a string.
2. Axios error with no `error.response`: "Connexion impossible. Vérifiez votre réseau, puis réessayez." (unchanged).
3. Otherwise: "Une erreur est survenue. Réessayez." (unchanged).

`getFieldErrors`, `isNotFound` and the 401 interceptor are unchanged.

**Client crash screens**
- `react-error-boundary` installed in `client/` as a dependency.
- `CrashScreen`: the AC-9 copy in the same card style as `BrokenState` (design system tokens, `btn`), button `onClick={() => window.location.reload()}`.
- `PageBoundary`: `<ErrorBoundary FallbackComponent={CrashScreen} resetKeys={[location.key]}>`; `AppLayout` wraps `<Outlet />` with it.
- `AppBoundary`: same fallback in a full height container, placed inside `BrowserRouter` around `<App />` (the fallback uses no router hook).
- React 19 already reports caught render errors to `console.error`; no `onError` handler is added.

**Value sourcing**

| Action | Value | Source |
|---|---|---|
| Any request | request id | `randomUUID()` in the request id middleware, stored on `req.id` |
| Any response | `X-Request-Id` header | `req.id` |
| 500 response | `requestId` | `req.id` |
| Crash log line | id, method, URL | `req.id`, `req.method`, `req.originalUrl` |
| morgan line | id | morgan token reading `req.id` |
| Error text on screen | message | `error.response.data.error.message` (server), else the existing client fallback strings |
| Reference on screen | 8 characters | `requestId.slice(0, 8)` from the 500 body |
| Page error box reason | text | `getErrorMessage(error)` from the failed query passed by the caller |
| Boundary reset | navigation | `useLocation().key` |

**Key invariants**
- A response body never contains a stack trace, SQL or driver message.
- `requestId` appears in a body only on a 500 and always equals that response's header.
- The client never displays text taken from a body that is not our error shape.

**Security model**: no new route and no permission change. The id is random and reveals nothing about the server; an incoming id is ignored so callers cannot write into the logs. Crash details stay in the browser console and are never sent anywhere.

**Configuration required**: none (no env variable, no secret).

**Critical test scenarios**
- Server `src/middlewares/error.test.ts` (no database): a small Express app assembled in the test from the real `requestId`, `express.json()`, `notFoundHandler` and `errorHandler` plus a route that throws, called through Supertest. Checks: the 500 body `requestId` is a UUID equal to the header; a 200 route, the unknown route 404 and a malformed JSON 400 all carry the header; an incoming `X-Request-Id` is not echoed; an `AppError` 409 body has no `requestId`; `console.error` (spied) receives the `[id] METHOD /path` prefix. No module is mocked, so spec 0001 rule 5 holds. Verifies **AC-1**, **AC-2**, **AC-3**
- Client `src/lib/api/client.test.ts`: `getErrorMessage` on built `AxiosError` values: 500 with `requestId` gets the reference; 409 keeps its message. Verifies **AC-4**
- Client page test (MSW): a list page whose handler answers 500 with a `requestId` shows the page error box with "Erreur interne du serveur. (réf. …)". Verifies **AC-4**, **AC-8**
- Client `PageBoundary` and `AppBoundary` tests: a child that throws while rendering shows the recovery screen; a link inside the router clears it and renders the next route; the outer boundary catches a crash outside the page area. Verifies **AC-9**, **AC-10**
- Manual (`/check verify`): stop Postgres and open `/tickets` to see the reference in the page error box and both log lines (AC-3).

## Build plan

Tracer Bullet: the first two tasks carry one 500 from the server log to the screen; the rest widen it.

1. Server: request id middleware mounted first, `Request.id` type, morgan token and formats, `errorHandler` logging the prefix and sending `requestId` on a 500, satisfies **AC-1**, **AC-2**, **AC-3**
2. Client: `ApiErrorBody.requestId`, `getErrorMessage` appends the reference on `INTERNAL_ERROR` (toasts and inline errors show it at once), satisfies **AC-4**
3. Dropped on 2026-12-24 (was **AC-5**, **AC-6**, **AC-7**)
4. Client: `BrokenState` takes `error` and shows `getErrorMessage(error)` as its second line; update its four callers, satisfies **AC-8**, **AC-4**
5. Client: install `react-error-boundary`; add `CrashScreen`, `PageBoundary` in `AppLayout`, `AppBoundary` in `main.tsx`, satisfies **AC-9**, **AC-10**
6. Server: OpenAPI `Error` schema `requestId` and the `X-Request-Id` response header, satisfies **AC-11**

## Consequences

**Positive**:
- Any 500 a user reports leads to its stack trace with one search.
- A render bug costs one page, not the whole app.

**Negative / tradeoffs**:
- The error shape gains an optional field, so the contract changes in four places: `errorHandler`, OpenAPI, `types.ts` and the AGENTS.md rule.
- 8 characters are not globally unique; at this volume a collision is unlikely, and the full UUID in the header and log settles any doubt.
- Logs stay plain text and browser crashes stay invisible to you until structured logging or crash tracking is added.
- A timeout still reads "Connexion impossible. Vérifiez votre réseau", even when the network is fine.
- `BrokenState` loses its fixed reassurance "Rien n’a été perdu" in favour of the real reason.
- One new client dependency to keep updated.

**Neutral**:
- No migration, no env variable; reverting is one revert per commit.
- A future proxy or host that sets its own request id would need a deliberate choice to trust it.

## Follow-up

- [ ] `/sync`: root AGENTS.md error shape rule becomes `{ error: { code, message, details?, requestId? } }` (`requestId` on 500 only); server AGENTS.md key files gain the request id middleware and the morgan id; client AGENTS.md notes `PageBoundary` and `AppBoundary` and that `BrokenState` takes the error.
- [ ] `/sync`: add to the root `## Agent skills` `Declined:` line the error boundary skills found for `react-error-boundary` (`agents-inc/skills@web-error-handling-error-boundaries`, `oakoss/agent-skills@react-error-handling`, `jacob-balslev/skills@error-boundary`, `onewave-ai/claude-skills@error-boundary-creator`): generic, none specific to the library, whose API this spec already pins.
- [ ] `docs/CONCEPTION.md` error section: mention `requestId` and `X-Request-Id` (that file has uncommitted edits, so update it with them).
- [ ] Later, with the live demo (feature 4) or after: structured JSON logs (`pino-http`) and browser crash tracking (Sentry), each as its own decision.
