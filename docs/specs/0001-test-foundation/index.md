# 0001. Test foundation: tools, test databases and conventions

**Date**: 2026-12-19
**Status**: In Progress

## Summary

This spec decides how every test in HelpDeskPro is written, and covers what the app already does. Most tests are API integration tests: real HTTP requests through Express into a real Postgres test database that receives the real migrations. The client gets unit tests for its rule helpers and page level tests with the network faked by MSW (a library that answers HTTP requests in place of the API), plus three Playwright journeys in a real browser. Every later feature adds its tests the same way.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As the developer, I want `npm test` to prove the business rules still hold, so that I can change code without breaking status transitions, SLA, permissions or login.
- As the developer, I want one obvious way to write a test, so that every later feature adds tests without new decisions.
- As someone reviewing the repo, I want to see the important rules tested against a real database, so that I can trust the app works.

**Acceptance criteria**:
- **AC-1**: In `server/`, `npm test` runs unit and integration tests and exits 0. `npm run test:unit` runs only `*.test.ts` files and needs no database. `npm run test:int` runs only `*.int.test.ts` files.
- **AC-2**: Integration tests run against the database `helpdeskpro_test` on the same Postgres server as `DATABASE_URL`. Before the run it is created if missing and migrated with `prisma migrate deploy`, so every CHECK constraint, `pg_trgm` and the GIN indexes exist. The run refuses to start when the target database name does not end in `_test` or `_e2e`. The dev database `helpdeskpro` is never read or written by any test.
- **AC-3**: Every integration test starts with `users`, `tickets` and `ticket_comments` empty and the 3 `sla_policies` rows present (high 4 h, medium 24 h, low 72 h). Integration test files run one at a time.
- **AC-4**: Status transitions. A unit test checks every pair in `ALLOWED_FROM`. Through `PATCH /api/tickets/:id/status`: every allowed transition by the assigned agent returns 200 with the new status; `resolvedAt` is set on `resolved` and cleared on `in_progress`; a transition not in the table returns 409 `INVALID_STATUS_TRANSITION`; any change on a closed ticket returns 409 `TICKET_CLOSED`; an admin changing the status of an unassigned ticket gets 409 `TICKET_NOT_ASSIGNED`.
- **AC-5**: SLA. Unit tests cover `computeDueAt` and all 4 values of `getSlaStatus` (`on_track`, `overdue`, `met`, `breached`), with `now` passed in. A ticket created through `POST /api/tickets` has `dueAt` equal to `createdAt` plus its priority's hours, and every ticket response carries `slaStatus`.
- **AC-6**: Permissions. Without a session, `GET /api/tickets` returns 401 `UNAUTHORIZED`. An agent gets 403 `FORBIDDEN` on `DELETE /api/tickets/:id`, on `PATCH /api/tickets/:id/assign`, on a status change of a ticket assigned to someone else, and on `PUT /api/tickets/:id` of a ticket they neither created nor are assigned. An admin succeeds on delete (open ticket), assign and edit.
- **AC-7**: Concurrent changes (`guardedWrite`). (a) When the write matches no row but the fresh ticket still passes the rules, the request returns 409 `TICKET_MODIFIED`. (b) When an admin reassigns the ticket to another agent between the check and the write, the first agent's status change returns 403 and the ticket keeps the admin's change.
- **AC-8**: Auth. A valid login returns 200 and sets the `access_token` cookie, and `GET /api/auth/me` with that cookie returns the user. A wrong password returns 401 `INVALID_CREDENTIALS`. The 11th failed login from the same client returns 429 `TOO_MANY_REQUESTS`. After `POST /api/auth/logout`, `GET /api/auth/me` returns 401.
- **AC-9**: In `client/`, `npm test` exits 0 with no API running. Unit tests cover `nextStatuses`, `canEdit`, `canDelete`, `statusBlockedReason` in `ticketRules.ts`, and the pure helpers in `format.ts`.
- **AC-10**: Client page tests with MSW. A visitor without a session who opens a protected route lands on `/login`. `LoginPage` shows the API's French message after a 401 and lands on the dashboard after a successful login. `TicketPage` shows only the actions the role allows: the assigned agent sees the status buttons and no delete button; an admin sees delete on an open ticket. A request with no MSW handler fails the test.
- **AC-11**: In `client/`, `npm run test:e2e` starts the API on port 3100 against `helpdeskpro_e2e` (migrated and seeded first) and the client on port 5174, then passes 3 journeys in Chromium: (1) Youssef logs in and sees the dashboard; (2) a visitor without a session opening `/tickets` is sent to `/login`; (3) Youssef opens "Impossible de se connecter au portail client" (seeded `in_progress`, assigned to him), resolves it, and sees the status "Résolu".
- **AC-12**: Every test file follows the *Standard definition* below, and the README explains how to run the server, client and E2E tests.

## Decision

**Chosen option**: an integration first test suite on a real, migrated Postgres, with client page tests on MSW and a few Playwright journeys.

The server is tested mostly through HTTP with Supertest against `helpdeskpro_test`, which gets the real migrations; pure rule functions get unit tests; the client tests its pages with the real hooks and cache and only the network faked; three Playwright journeys run against their own `helpdeskpro_e2e` database.

**Implementation skills**: `vitest-unit-testing` (`perdolique/workflow`, `.claude/skills/vitest-unit-testing/`) · `playwright-cli` (`@playwright/cli`, `.claude/skills/playwright-cli/`) · `prisma-cli` (`prisma/skills`, `.claude/skills/prisma-cli/`, for `migrate deploy`, `db seed` and the agent safety rule on `migrate reset`) · `msw` (`anivar/msw-skill`, `.claude/skills/msw/`, MSW v2 and v3 handler rules)

## Standard definition

### Tools

| Layer | Tool | Where |
|---|---|---|
| Test runner (both packages) | Vitest, latest stable | `server/`, `client/` |
| HTTP calls into Express | Supertest | `server/` |
| Rendering and querying the UI | React Testing Library, `@testing-library/user-event`, `@testing-library/jest-dom`, jsdom | `client/` |
| Faking the API in client tests | MSW (`msw/node`, `setupServer`) | `client/` |
| End to end | `@playwright/test`, Chromium only | `client/` |

### File layout and naming

```
server/
├─ vitest.config.ts                  two projects: unit, integration
└─ src/
   ├─ modules/tickets/
   │  ├─ sla.test.ts                 unit: pure function, no database
   │  ├─ transitions.test.ts         unit
   │  ├─ tickets.int.test.ts         integration: HTTP + real database
   │  └─ tickets.race.int.test.ts    integration: guardedWrite races
   ├─ modules/auth/
   │  ├─ auth.int.test.ts
   │  └─ auth.rate-limit.int.test.ts the 429 in its own file (fresh limiter)
   └─ test/                          shared tools, never shipped
      ├─ db.ts                       test database URL, name guard, truncate
      ├─ global-setup.ts             create DB if missing, migrate deploy, SLA policies
      ├─ setup-integration.ts        beforeEach: truncate
      ├─ factories.ts                createUser, createTicket, SLA_HOURS, TEST_PASSWORD
      ├─ http.ts                     loginAs(user): a Supertest agent holding the cookie
      └─ serve-e2e.ts                prepares helpdeskpro_e2e and starts the API for Playwright

client/
├─ vite.config.ts                    gains a `test` block
├─ playwright.config.ts
├─ e2e/                              *.spec.ts: Playwright only
└─ src/
   ├─ lib/ticketRules.test.ts        unit
   ├─ lib/format.test.ts             unit
   ├─ auth/ProtectedRoute.test.tsx   page level (integration)
   ├─ pages/LoginPage.test.tsx
   ├─ pages/TicketPage.test.tsx
   └─ test/
      ├─ setup.ts                    jest-dom matchers, MSW listen/reset/close, cleanup
      ├─ server.ts                   MSW server and default handlers
      ├─ fixtures.ts                 makeUser, makeTicket (typed from src/types.ts)
      └─ render.tsx                  renderPage(path, { user }): fresh QueryClient, router, toaster
```

- `*.test.ts(x)` is Vitest, `*.int.test.ts` is a Vitest test that needs the database, `*.spec.ts` is Playwright. Each runner only picks up its own pattern.
- Tests sit next to the file they test. Shared helpers live in `src/test/` and nowhere else.
- Server integration files are named after the module (`tickets.int.test.ts`); a second file per module only when it needs its own isolation (`*.race.int.test.ts`, `*.rate-limit.int.test.ts`).
- Client page tests target pages and `ProtectedRoute`, not small components; pages cover them on the way.

### Canonical patterns

Server integration test:

```ts
import { describe, expect, it } from 'vitest';
import { createTicket, createUser } from '../../test/factories.js';
import { loginAs } from '../../test/http.js';

describe('PATCH /api/tickets/:id/status', () => {
  it('lets the assigned agent resolve an in progress ticket', async () => {
    // Arrange
    const agent = await createUser({ role: 'agent' });
    const ticket = await createTicket({ status: 'in_progress', assignedTo: agent });
    const client = await loginAs(agent);

    // Act
    const res = await client.patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('resolved');
    expect(res.body.resolvedAt).not.toBeNull();
  });

  it('refuses an agent who is not the assignee', async () => {
    const [agent, other] = await Promise.all([createUser({ role: 'agent' }), createUser({ role: 'agent' })]);
    const ticket = await createTicket({ status: 'in_progress', assignedTo: other });

    const res = await (await loginAs(agent)).patch(`/api/tickets/${ticket.id}/status`).send({ status: 'resolved' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
```

Client page test:

```tsx
it('shows the API message when the credentials are wrong', async () => {
  server.use(
    http.post('*/api/auth/login', () =>
      HttpResponse.json(
        { error: { code: 'INVALID_CREDENTIALS', message: 'Email ou mot de passe incorrect.' } },
        { status: 401 },
      ),
    ),
  );
  const user = userEvent.setup();
  renderPage('/login', { user: null });

  await user.type(screen.getByLabelText(/email/i), 'youssef@helpdeskpro.ma');
  await user.type(screen.getByLabelText(/mot de passe/i), 'wrong');
  await user.click(screen.getByRole('button', { name: /se connecter/i }));

  expect(await screen.findByText('Email ou mot de passe incorrect.')).toBeInTheDocument();
});
```

### Rules

1. **Arrange, act, assert**, one behavior per `it`. Test names are English sentences about behavior (`refuses an agent who is not the assignee`); `describe` names the endpoint or function.
2. **Each test builds its own data** with factories (`createUser`, `createTicket`, `makeTicket`). No test relies on another test's data or on the seed (E2E is the only consumer of the seed).
3. **Assert on stable contracts.** Server tests assert the status code and `error.code`, never the French message text. Client tests assert what the user sees, using the message from the MSW handler of that test.
4. **Query the UI like a user**: `getByRole`, `getByLabelText`, `findByText`; no test ids, no CSS selectors, no snapshot tests.
5. **No mocking of Prisma, Express or our own modules**, with one exception: the race tests in `tickets.race.int.test.ts` spy on `prisma.ticket.updateMany` to place a change exactly between the check and the write.
6. **Time is passed in, not faked**: pure functions take `now` as a parameter (as `getSlaStatus` does). Fake timers only when code reads the clock itself and cannot take it as a parameter.
7. **Explicit imports** from `vitest` (`describe`, `it`, `expect`, `vi`); no globals.
8. **No coverage percentage target.** Each feature's acceptance criteria decide what is tested.

### Test databases

| Database | Used by | Prepared by | Cleaned |
|---|---|---|---|
| `helpdeskpro` | `npm run dev`, never tests | you (`db:migrate`, `db:seed`) | never by tests |
| `helpdeskpro_test` | server integration tests | Vitest global setup: create if missing, `prisma migrate deploy`, upsert the 3 SLA policies | `TRUNCATE ticket_comments, tickets, users RESTART IDENTITY CASCADE` before every test |
| `helpdeskpro_e2e` | Playwright | `serve-e2e.ts`: create if missing, `prisma migrate deploy`, `prisma db seed` (the seed wipes and refills) | at the start of every E2E run |

- Both test database URLs are **derived** from `DATABASE_URL` by replacing only the database name, so they work with any local credentials and in CI without a new variable.
- **Name guard**: the helper that returns the URL throws unless the database name ends in `_test` or `_e2e`. Global setup, truncate and `serve-e2e.ts` all go through it, so a misconfigured run cannot wipe the dev database.
- **Never `prisma migrate reset` or `db push`** in test tooling: `db push` skips the hand written SQL, and `migrate reset` is destructive and blocked for AI agents without consent. `migrate deploy` only applies pending migrations.

### Value sourcing

| Action | Value | Source |
|---|---|---|
| Server tests | `DATABASE_URL` | derived: dev `DATABASE_URL` (env, else `server/.env`) with the database name replaced by `helpdeskpro_test`; computed in `vitest.config.ts` and passed as `test.env`, which wins over `.env` (`process.loadEnvFile` does not override existing variables, checked on Node 24) |
| Server tests | `NODE_ENV`, `JWT_SECRET`, `CLIENT_URL` | fixed in `vitest.config.ts`: `test`, a constant of 32+ characters, `http://localhost:5173` |
| Server tests | SLA hours per priority | `SLA_HOURS` in `src/test/factories.ts` (high 4, medium 24, low 72, same as `prisma/seed.ts`); global setup upserts them, AC-5 asserts against them |
| Server tests | a user's password for `loginAs` | `TEST_PASSWORD` constant in `factories.ts`, hashed with `hashPassword` from `modules/auth/password.ts` |
| Race test (a) | zero matched rows | `vi.spyOn(prisma.ticket, 'updateMany').mockResolvedValueOnce({ count: 0 })` |
| Race test (b) | the concurrent change | inside a one time `updateMany` spy: `prisma.ticket.update` reassigns the ticket to another agent, then the original `updateMany` runs |
| Client tests | `VITE_API_URL` | fixed in the `test` block of `vite.config.ts` (`http://localhost:3000/api`); `lib/api/client.ts` throws without it |
| Client tests | the session user | `renderPage(path, { user })` overrides the default `GET /api/auth/me` handler (`user: null` answers 401) |
| E2E | API and client ports | constants in `playwright.config.ts`: API 3100, client 5174, so a running dev server is never reused (`reuseExistingServer: false`) |
| E2E | API env | set by `serve-e2e.ts` before it imports the app: `PORT=3100`, `CLIENT_URL=http://localhost:5174`, `DATABASE_URL` derived with `helpdeskpro_e2e` |
| E2E | client API URL | `VITE_API_URL=http://localhost:3100/api` in the client `webServer` env (process env wins over `client/.env`) |
| E2E | accounts and ticket | `prisma/seed.ts`: `youssef@helpdeskpro.ma` / `Agent123!`, ticket "Impossible de se connecter au portail client" |

### Scripts

| Package | Script | Runs |
|---|---|---|
| server | `test` | `vitest run` (both projects) |
| server | `test:unit` | `vitest run --project unit` |
| server | `test:int` | `vitest run --project integration` |
| server | `test:watch` | `vitest` |
| server | `serve:e2e` | `tsx src/test/serve-e2e.ts` (called by Playwright) |
| client | `test` | `vitest run` |
| client | `test:watch` | `vitest` |
| client | `test:e2e` | `playwright test` |

`npm test` never runs E2E: it stays fast and needs no browser.

### Replaces

- No tests at all; `npm run build` as the only check.

### Enforcement

- File patterns are enforced by the runners: a file that does not match `*.test.ts(x)`, `*.int.test.ts` or `e2e/*.spec.ts` does not run.
- `tsconfig.build.json` excludes `src/**/*.test.ts` and `src/test/`, so tests never reach `dist/`.
- `npm run typecheck` covers test files in both packages (the client's `e2e/` and `playwright.config.ts` through `tsconfig.node.json`).
- Feature 2 (CI) will run `npm test` and `npm run test:e2e` on every push; until then, the rules above rely on review.

### Rollout

New code immediately. This feature also writes the first suite for the existing app (the acceptance criteria above).

### Exceptions

- `tickets.race.int.test.ts` may spy on Prisma (rule 5).
- E2E uses the seed accounts instead of factories (rule 2), because it runs against a separate server process.

## Build plan

Tracer Bullet: the first slice wires a thin test through every layer (server unit, server integration, client, E2E), each later slice thickens one layer.

**Slice 1: one green test per layer**
1. Server tooling: install `vitest`, `supertest`, `@types/supertest`; write `vitest.config.ts` with the `unit` and `integration` projects; `src/test/db.ts` (URL derivation and name guard), `global-setup.ts` (create the database when missing, `prisma migrate deploy`, upsert SLA policies), `setup-integration.ts` (truncate), `factories.ts`, `http.ts`; add the scripts; exclude tests in `tsconfig.build.json`. First tests: `sla.test.ts` with one `getSlaStatus` case, `auth.int.test.ts` with the successful login. Satisfies **AC-1**, **AC-2**, **AC-3**.
2. Client tooling: install `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom`, `msw`; add the `test` block; write `src/test/setup.ts`, `server.ts` (with `onUnhandledRequest: 'error'`), `fixtures.ts`, `render.tsx`. First tests: one `ticketRules.test.ts` case and `ProtectedRoute.test.tsx`. Satisfies **AC-9**, **AC-10**.
3. E2E tooling: install `@playwright/test` and Chromium; write `server/src/test/serve-e2e.ts` and the `serve:e2e` script; `playwright.config.ts` with two `webServer` entries; journey 1 (login). Satisfies **AC-11**.

**Slice 2: server rules**
4. `transitions.test.ts` (`it.each` over every status pair) and the rest of `sla.test.ts`. Satisfies **AC-4**, **AC-5**.
5. `tickets.int.test.ts`: transitions, `resolvedAt`, `dueAt` on creation, `slaStatus`, every permission case. Satisfies **AC-4**, **AC-5**, **AC-6**.
6. `tickets.race.int.test.ts`: race (a) and (b). Satisfies **AC-7**.
7. `auth.int.test.ts` (wrong password, `me`, logout) and `auth.rate-limit.int.test.ts`. Satisfies **AC-8**.

**Slice 3: client pages**
8. Complete `ticketRules.test.ts` and add `format.test.ts`. Satisfies **AC-9**.
9. `LoginPage.test.tsx` and `TicketPage.test.tsx` (agent and admin views). Satisfies **AC-10**.

**Slice 4: journeys and docs**
10. Journeys 2 (protected redirect) and 3 (Youssef resolves the seeded ticket). Satisfies **AC-11**.
11. README "Tests" section: the three databases, the scripts, `pg_ctl start` first. Satisfies **AC-12**.

## Consequences

**Positive**:
- The rules that matter (transitions, SLA, permissions, the 409) are proven through the same path the client uses, including the database constraints.
- Later features follow one pattern; adding a test is copying a nearby file.
- No Docker, no new service: the Postgres you already run serves dev, tests and E2E.

**Negative / tradeoffs**:
- Integration files run one at a time, so the server suite slows as it grows (seconds now, maybe a minute in a year). Splitting by database per worker is the fix if it ever hurts.
- Tests need the local Postgres running (`pg_ctl start` after a reboot); `npm run test:unit` is the only database free run.
- The race test (a) forces the write result with a spy, so it proves our handling of a lost race, not Postgres's locking.
- `VITE_API_URL`, `SLA_HOURS` and the seed values are repeated in test config and fixtures; a change in one place needs the other.
- E2E adds a browser download (about 150 MB for Chromium) and two server processes per run.

**Neutral**:
- `vi.spyOn` on a Prisma model method must work with the generated client; if it does not, the race tests fall back to `vi.mock` of `lib/prisma.js` wrapping the real client. The build confirms which.
- Whether `prisma migrate deploy` creates a missing database is confirmed at build; if it does not, global setup creates it with `CREATE DATABASE` through the `postgres` maintenance database.

## Follow-up

- [ ] `/sync` adds a "Tests" convention block to `server/AGENTS.md` and `client/AGENTS.md` (layout, patterns, the three databases) and lists the new tools in the root `## Stack`.
- [ ] `/sync` lists the installed `msw` skill in the root `## Agent skills` and notes that no Supertest or React Testing Library skill was installed (weak registry matches; their APIs are small and stable).
- [ ] The first `/test` run creates `test-preferences.json`; answer with these choices (Vitest, Supertest, MSW, Playwright, tests next to the code).
- [ ] Feature 2 (CI): a Postgres service in GitHub Actions, then `npm test` in both packages and `npm run test:e2e`.
- [ ] `client/AGENTS.md` still says "No lint and no tests are set up"; `/sync` updates it once this ships.
