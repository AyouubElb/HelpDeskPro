# 0004. Error handling polish: request ids, honest client messages, crash screens

**Date**: 2026-12-23
**Status**: Proposed

## Summary

Every API request gets a random id. The server sends it back in a header, writes it in its log lines, and on a 500 also puts it in the error body, so the user sees "Erreur interne du serveur. (réf. a1b2c3d4)" and you find the matching log line by searching those 8 characters. When the server never answers, the client says what really happened (too slow, no network, or server unavailable) instead of blaming the network. A crash while React draws a page shows a recovery screen instead of a blank page. Everything else keeps working as today: the server's French messages stay the text the user reads.

## Context

The error contract already works: one shape `{ error: { code, message, details? } }`, stable codes, French messages the UI shows as is. Four gaps remain.

- **No link between what the user sees and the log.** An unexpected error logs its stack with `console.error(err)` and answers "Erreur interne du serveur." Nothing ties a user's screenshot to one log line among many.
- **Wrong message when the server is slow.** The axios instance gives up after 10 s. A timeout has no response, so `getErrorMessage` falls into the "no response" branch and says "Connexion impossible. Vérifiez votre réseau", which is false. The hosted database (spec 0003) sleeps when idle, so the first request after a pause is the likely slow one. A response that is not our JSON (a hosting error page during a deploy) gets the generic "Une erreur est survenue".
- **Page error boxes hide the reason.** `BrokenState` (first load failure of a page) shows fixed text, so neither a reference nor the real cause reaches that screen.
- **Blank screen on a render crash.** The client has no error boundary (a React component that catches errors thrown while drawing its children). One bad dereference in a page unmounts the whole app.

Constraints: the API stays the authority for messages; validation and the error shape are shared by both packages and the hand written OpenAPI document; spec 0001 test rules apply (no mocking of Prisma, Express or our own modules).

## Requirements

**User stories**:
- As an agent, I want a crash to give me a short reference, so that I can report it and the admin finds the cause.
- As the developer, I want each log line to carry the request id, so that one search connects a screenshot to its stack trace.
- As a user, I want a slow server, a dead network and an unavailable server to read differently, so that I know whether to wait, check my connection, or retry.
- As a user, I want a page that crashes to keep the menu and offer a reload, so that I am never stuck on a white screen.

**Acceptance criteria**:
- **AC-1**: Request id. Every API response, success or error (including the unknown route 404 and malformed JSON 400), carries an `X-Request-Id` header holding a UUID v4 the server generated for that request. An `X-Request-Id` sent by the caller is ignored and never echoed.
- **AC-2**: 500 body. An unexpected error returns 500 `{ error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur.", requestId } }`, where `requestId` equals the response's `X-Request-Id`. No other response puts `requestId` in its body. No stack trace, SQL or Prisma text ever appears in a body.
- **AC-3**: Logs. Outside tests, every morgan request line starts with `[<requestId>]`. An unexpected error logs one `console.error` line starting with `[<requestId>] <METHOD> <originalUrl>`, followed by the error and its stack. With Postgres stopped, loading a page shows a reference on screen, and searching the server output for those 8 characters finds both lines of that request.
- **AC-4**: Reference on screen. When the API answers 500 with a `requestId`, every surface showing an API error (toast, inline error, page error box) shows the server message followed by ` (réf. <first 8 characters of requestId>)`, e.g. "Erreur interne du serveur. (réf. a1b2c3d4)". Any other API error shows its server message unchanged.
- **AC-5**: Timeout. A request with no answer after 10 s shows, for a `GET`: "Le serveur met trop de temps à répondre. Réessayez dans un instant." For any other method: "Le serveur met trop de temps à répondre. La modification a peut-être été enregistrée : vérifiez avant de réessayer." (thin no break space before the colon). The timeout stays 10 s and nothing is retried automatically.
- **AC-6**: No network. A request that fails with no response for any reason other than the timeout shows "Connexion impossible. Vérifiez votre réseau, puis réessayez." (unchanged).
- **AC-7**: Not our JSON. A response whose body has no `error.message` string (a hosting HTML error page, an empty body) shows "Le serveur est momentanément indisponible. Réessayez dans un instant."
- **AC-8**: Page error box. `BrokenState` keeps its title "Cette page n’a pas pu s’afficher" and its "Réessayer" button; its second line becomes the reason from `getErrorMessage`. Every caller (`ProtectedRoute`, `DashboardPage`, `TicketsPage`, `TicketPage`) passes its query error.
- **AC-9**: Page crash. An error thrown while rendering a page inside `AppLayout` replaces only the main area with the recovery screen: title "Cette page a rencontré une erreur.", text "Rechargez la page. Si le problème continue, prévenez l’administrateur.", and a "Recharger la page" button that reloads the browser page. The menu stays visible and usable; navigating to any URL clears the error and renders the new page.
- **AC-10**: Safety net. An error thrown while rendering outside the page area (`AppLayout` itself, `LoginPage`, `ProtectedRoute`) shows the same recovery screen as a full page. No render error ever leaves a blank screen. Crashes are reported only to the browser console.
- **AC-11**: Contract docs. The OpenAPI `Error` schema documents the optional `requestId` (string, uuid, present only on 500), and every operation documents the `X-Request-Id` response header (or a shared header component referenced by them). The client `ApiErrorBody` type gains `requestId?: string`.

## Options considered

### Option 1: Fix in place on the current tools

Add a request id middleware, put the id in the morgan format and the crash log, extend `errorHandler` and `getErrorMessage`, pass the error to `BrokenState`, and wrap the page area and the app in `react-error-boundary`.

**Pros**: small diff on code you already know; one tiny new dependency; every existing caller of `getErrorMessage` benefits at once.
**Cons**: logs stay plain text, fine to read but weak for a log search tool; browser crashes stay invisible to you.

### Option 2: Structured logging and crash tracking

Replace morgan with `pino-http` (JSON logs with a built in request id) and send browser crashes to Sentry.

**Pros**: the professional end state: searchable JSON logs, crash alerts with stack traces from real users.
**Cons**: two new dependencies, a hosted account, a DSN secret and a privacy review; every log line changes shape before any log viewer exists to use it.

### Option 3: Client owned messages

The client keeps a French message for every `ErrorCode` and ignores the server text.

**Pros**: the UI controls its wording per screen.
**Cons**: every message exists twice and drifts; breaks the rule that the UI shows API messages as is; solves no gap listed in Context.

### Option 4: React Router data mode for crash screens

Move `App.tsx` from `<Routes>` to `createBrowserRouter` and use `errorElement` per route.

**Pros**: crash screens per route, built into the router.
**Cons**: rewrites the routing of the whole app for one feature; `ProtectedRoute` and layout routes must be reworked.

## Decision

**Chosen option**: Option 1: Fix in place on the current tools

Keep morgan and add a server generated request id to headers, logs and 500 bodies; teach `getErrorMessage` the timeout, no network and non JSON cases plus the reference; show the reason in `BrokenState`; catch render crashes with `react-error-boundary` around the page area and around the app.

## Rationale

Every gap in Context sits in code that already exists and is already central: one error middleware, one message helper, one page error box. Fixing those few places reaches every screen at once, which fits a project with little build and review time. The server keeps its French messages because the gaps are all cases where the server said nothing (timeout, no network, a host page); a client message table would duplicate text without fixing any of them.

Structured logs and Sentry (Option 2) are the right later step, but they pay off only once the live demo (feature 4) has a log viewer and real users; today they add an account, a secret and a new log format for no reader. The reference shows only on a 500 because a 4xx message already tells the user what to do. `react-error-boundary` replaces about 30 lines of the only class component the codebase would have, and its `resetKeys` gives the reset on navigation for free; the router's `errorElement` (Option 4) would cost a routing rewrite.

Decided without a question (runner up in brackets):
- The server always generates the id and ignores an incoming `X-Request-Id`, so a caller cannot inject text into the logs (trusting a proxy's id: no proxy exists yet).
- The id middleware is the first middleware, so even a body parser error has an id (after helmet: those errors would lose the id).
- The reference shown is the first 8 hex characters of the UUID: short enough to read aloud, and as a prefix of the logged UUID it finds the line (a separate short id: two ids to keep in step).
- The client reads the id from the body, so CORS needs no `exposedHeaders` (reading the header: one more config line to forget).
- The boundary resets on `location.key`, which changes on every navigation, including a click on the menu link of the current path (`location.pathname`: clicking "Tickets" while on `/tickets?page=2` would not clear the error).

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
1. Not an axios error: "Une erreur est survenue. Réessayez."
2. Timeout (`error.code` is `ECONNABORTED` or `ETIMEDOUT`): the `GET` or the write message from AC-5, chosen by `error.config.method`.
3. No `error.response`: the no network message (AC-6).
4. Body has a string `error.message`: that message, plus ` (réf. <8 chars>)` when `error.code` is `INTERNAL_ERROR` and `requestId` is a string.
5. Otherwise: the unavailable message (AC-7).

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
| Error text on screen | message | `error.response.data.error.message` (server), else the client strings in AC-5 to AC-7 |
| Reference on screen | 8 characters | `requestId.slice(0, 8)` from the 500 body |
| Timeout variant | read or write | `error.config.method` (`get` means read) |
| Page error box reason | text | `getErrorMessage(error)` from the failed query passed by the caller |
| Boundary reset | navigation | `useLocation().key` |

**Key invariants**
- A response body never contains a stack trace, SQL or driver message.
- `requestId` appears in a body only on a 500 and always equals that response's header.
- The client never displays text taken from a body that is not our error shape.
- No request is retried automatically on timeout.

**Security model**: no new route and no permission change. The id is random and reveals nothing about the server; an incoming id is ignored so callers cannot write into the logs. Crash details stay in the browser console and are never sent anywhere.

**Configuration required**: none (no env variable, no secret).

**Critical test scenarios**
- Server `src/middlewares/error.test.ts` (no database): a small Express app assembled in the test from the real `requestId`, `express.json()`, `notFoundHandler` and `errorHandler` plus a route that throws, called through Supertest. Checks: the 500 body `requestId` is a UUID equal to the header; a 200 route, the unknown route 404 and a malformed JSON 400 all carry the header; an incoming `X-Request-Id` is not echoed; an `AppError` 409 body has no `requestId`; `console.error` (spied) receives the `[id] METHOD /path` prefix. No module is mocked, so spec 0001 rule 5 holds. Verifies **AC-1**, **AC-2**, **AC-3**
- Client `src/lib/api/client.test.ts`: `getErrorMessage` on built `AxiosError` values: 500 with `requestId` gets the reference; 409 keeps its message; timeout on `get` and on `post`; no response; HTML body; a non axios error. Verifies **AC-4**, **AC-5**, **AC-6**, **AC-7**
- Client page test (MSW): a list page whose handler answers 500 with a `requestId` shows the page error box with "Erreur interne du serveur. (réf. …)". Verifies **AC-4**, **AC-8**
- Client `PageBoundary` and `AppBoundary` tests: a child that throws while rendering shows the recovery screen; a link inside the router clears it and renders the next route; the outer boundary catches a crash outside the page area. Verifies **AC-9**, **AC-10**
- Manual (`/check verify`): stop Postgres and open `/tickets` to see the reference in the page error box and both log lines (AC-3); DevTools offline mode for AC-6; DevTools custom throttling with latency above 10 s for both AC-5 variants.

## Build plan

Tracer Bullet: the first two tasks carry one 500 from the server log to the screen; the rest widen it.

1. Server: request id middleware mounted first, `Request.id` type, morgan token and formats, `errorHandler` logging the prefix and sending `requestId` on a 500, satisfies **AC-1**, **AC-2**, **AC-3**
2. Client: `ApiErrorBody.requestId`, `getErrorMessage` appends the reference on `INTERNAL_ERROR` (toasts and inline errors show it at once), satisfies **AC-4**
3. Client: `getErrorMessage` timeout (read and write variants), no network and non JSON rules in the order above, satisfies **AC-5**, **AC-6**, **AC-7**
4. Client: `BrokenState` takes `error` and shows `getErrorMessage(error)` as its second line; update its four callers, satisfies **AC-8**, **AC-4**
5. Client: install `react-error-boundary`; add `CrashScreen`, `PageBoundary` in `AppLayout`, `AppBoundary` in `main.tsx`, satisfies **AC-9**, **AC-10**
6. Server: OpenAPI `Error` schema `requestId` and the `X-Request-Id` response header, satisfies **AC-11**

## Consequences

**Positive**:
- Any 500 a user reports leads to its stack trace with one search.
- Timeouts, network loss and host outages read differently and truthfully, including on the very first page after a database wake up.
- A render bug costs one page, not the whole app.

**Negative / tradeoffs**:
- The error shape gains an optional field, so the contract changes in four places: `errorHandler`, OpenAPI, `types.ts` and the AGENTS.md rule.
- 8 characters are not globally unique; at this volume a collision is unlikely, and the full UUID in the header and log settles any doubt.
- Logs stay plain text and browser crashes stay invisible to you until structured logging or crash tracking is added.
- The write timeout warning may worry a user when nothing was saved; that is the honest price of not knowing.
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
