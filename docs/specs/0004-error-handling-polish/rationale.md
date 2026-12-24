# 0004. Error handling polish: rationale

## Context

The error contract already works: one shape `{ error: { code, message, details? } }`, stable codes, French messages the UI shows as is. Four gaps remain.

- **No link between what the user sees and the log.** An unexpected error logs its stack with `console.error(err)` and answers "Erreur interne du serveur." Nothing ties a user's screenshot to one log line among many.
- **Wrong message when the server is slow.** The axios instance gives up after 10 s. A timeout has no response, so `getErrorMessage` falls into the "no response" branch and says "Connexion impossible. Vérifiez votre réseau", which is false. The hosted database (spec 0003) sleeps when idle, so the first request after a pause is the likely slow one. A response that is not our JSON (a hosting error page during a deploy) gets the generic "Une erreur est survenue".
- **Page error boxes hide the reason.** `BrokenState` (first load failure of a page) shows fixed text, so neither a reference nor the real cause reaches that screen.
- **Blank screen on a render crash.** The client has no error boundary (a React component that catches errors thrown while drawing its children). One bad dereference in a page unmounts the whole app.

Constraints: the API stays the authority for messages; validation and the error shape are shared by both packages and the hand written OpenAPI document; spec 0001 test rules apply (no mocking of Prisma, Express or our own modules).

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

## Rationale

Every gap in Context sits in code that already exists and is already central: one error middleware, one message helper, one page error box. Fixing those few places reaches every screen at once, which fits a project with little build and review time. The server keeps its French messages because the gaps are all cases where the server said nothing (timeout, no network, a host page); a client message table would duplicate text without fixing any of them.

Structured logs and Sentry (Option 2) are the right later step, but they pay off only once the live demo (feature 4) has a log viewer and real users; today they add an account, a secret and a new log format for no reader. The reference shows only on a 500 because a 4xx message already tells the user what to do. `react-error-boundary` replaces about 30 lines of the only class component the codebase would have, and its `resetKeys` gives the reset on navigation for free; the router's `errorElement` (Option 4) would cost a routing rewrite.

Decided without a question (runner up in brackets):
- The server always generates the id and ignores an incoming `X-Request-Id`, so a caller cannot inject text into the logs (trusting a proxy's id: no proxy exists yet).
- The id middleware is the first middleware, so even a body parser error has an id (after helmet: those errors would lose the id).
- The reference shown is the first 8 hex characters of the UUID: short enough to read aloud, and as a prefix of the logged UUID it finds the line (a separate short id: two ids to keep in step).
- The client reads the id from the body, so CORS needs no `exposedHeaders` (reading the header: one more config line to forget).
- The boundary resets on `location.key`, which changes on every navigation, including a click on the menu link of the current path (`location.pathname`: clicking "Tickets" while on `/tickets?page=2` would not clear the error).
