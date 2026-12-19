# 0001. Test foundation: decision record

## Context

HelpDeskPro has no tests. The only check is `npm run build`. Every planned feature (customer record, SLA engine, notifications, user management) changes rules that already exist, so without a safety net each change risks silently breaking a status transition or a permission.

The rules that matter live across several layers at once. A status change goes through the route, `authenticate`, `requireRole`, Zod parsing, `checkStatusChange`, `guardedWrite` (a check, then an `updateMany` whose WHERE repeats the check), and finally 8 CHECK constraints written by hand in the init migration (for example "a resolved ticket has `resolvedAt`"). A test that sees only one of these layers can pass while the chain is broken.

Forces that shape the choice:
- **Real Postgres features**: `pg_trgm`, GIN indexes and CHECK constraints exist only in the migration SQL, not in `schema.prisma`.
- **Local setup**: Postgres is installed with Scoop on Windows (not a service, started with `pg_ctl start`). Docker is not part of the workflow.
- **Prisma 7 agent safety**: `migrate reset` and `db push --force-reset` are blocked when an AI agent runs them without explicit consent, and much of the work here is run by agents.
- **The client** holds no business authority but has real logic that breaks: the axios client, the 401 interceptor, cache updates after mutations, and mirrored rules that hide forbidden actions.
- **Simplicity**: one developer; every part of the setup should be explainable in a sentence.
- The scope's "done when" for this feature: green `npm test` in both packages; conventions recorded; coverage of status transitions, SLA states, permissions, the 409 on concurrent changes, login and protected pages.

## Options considered

### Test balance

**Option A: integration first (chosen).** Most tests send HTTP requests through Express into a real database; pure functions get unit tests; a few E2E journeys on top.
- Pros: proves the whole chain including database constraints; tests survive refactors inside a module.
- Cons: needs a running Postgres; slower than pure unit tests.

**Option B: unit first with Prisma mocked.** Test each service with a fake Prisma client.
- Pros: very fast; no database needed.
- Cons: tests the mock, not the database; misses every CHECK constraint and the real `updateMany` behavior that `guardedWrite` depends on.

### Test database

**Separate database on the local server (chosen).** `helpdeskpro_test` and `helpdeskpro_e2e` next to the dev database, migrated with `prisma migrate deploy`.
- Pros: nothing to install; instant start; same idea as a Postgres service in CI.
- Cons: depends on the local Postgres version and on remembering `pg_ctl start`.

**Testcontainers.** A fresh Postgres in Docker per run.
- Pros: full isolation; pinned Postgres version.
- Cons: needs Docker Desktop running on Windows; 5 to 10 s per start.

**Prisma dev (PGlite) with `db push`**, as in the Prisma testing series article.
- Pros: zero setup.
- Cons: `db push` builds the schema from `schema.prisma` only, so the hand written SQL is missing and tests can pass where the real database refuses.

### Cleaning between tests

**TRUNCATE before each test (chosen)**: one statement, keeps `sla_policies`.
**`deleteMany` per table in a transaction** (the article's way): works, but the delete order must be maintained as tables are added.
**Per file only**: faster, but tests in one file depend on each other.

### The 409 on concurrent changes

**Simulate the race with a spy (chosen)**: deterministic, real database and real service code.
**Two parallel requests with `Promise.all`**: closer to real life, but timing decides the winner, so the test can be flaky.
**Not tested**: listed in the scope's "done when", so not acceptable.

### Faking the API in client tests

**MSW (chosen)**: intercepts HTTP; hooks, axios client, interceptor and cache run for real.
**Mocking the hooks**: simple, but skips the code most likely to break.
**Vitest Browser Mode with MSW**: real Chromium, but more setup and slower than jsdom, and no rule in this app needs a real browser to be proven at page level.

### End to end

**Playwright now, 3 journeys, in `client/e2e/` against `helpdeskpro_e2e` (chosen).**
**Later, with CI**: smaller feature, but login and protected pages would only be tested at page level.
**A root `e2e/` package**: clearer that it spans both apps, but a third `package.json` to maintain.

## Rationale

Integration first follows from where the rules live: across layers and in the database. A unit test with a mocked Prisma would never see `tickets_resolved_at_status_chk` or the `updateMany` WHERE clause that makes `guardedWrite` safe, so it would give confidence exactly where the code is weakest.

For the same reason the test database must receive the real migrations. The Prisma article is followed for its structure (Vitest, Supertest, an app imported without `listen()`, `fileParallelism: false`, a reset before each test) but not for `prisma dev` and `db push`, which would drop the hand written SQL. `migrate deploy` is also the only migration command that is not destructive, so it runs the same for the developer, for agents (no consent checkpoint) and in CI. A separate database on the Postgres already running costs nothing new; Testcontainers would add Docker on Windows for isolation a single developer does not need yet.

The name guard (`_test` or `_e2e` only) exists because every piece of test tooling empties tables. A wrong environment variable must fail loudly, not wipe the dev data.

On the client, MSW keeps the real request path under test: interceptors, cache invalidation and error extraction, the places this kind of app usually breaks. Page level tests cover small components on the way, so there are fewer files to maintain. Playwright runs on its own ports (3100, 5174) and its own database so that it can never reuse a running dev server and change dev data, and never races the server suite's TRUNCATE.

The login limiter stays real: Vitest loads each test file in isolation, so each file starts with a fresh in memory counter, and the one test that proves the 429 has its own file. No production code changes only for tests.
