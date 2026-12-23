# Verify: Hosted database · spec 0003 · updated 2026-12-23
_Steps derived from spec 0003 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## Neon and migrations (verified 2026-12-23)
Code covered: server/package.json (db:deploy:hosted), server/.env.hosted (untracked)
- [x] Neon project in aws-eu-central-1, database `helpdeskpro`; `SHOW server_version` → 18.7 → AC-1
- [x] `.env.hosted` holds one `DATABASE_URL` line: direct host (no `-pooler`), database `helpdeskpro`, query `?sslmode=verify-full` only → AC-2
- [x] `git check-ignore server/.env.hosted` → ignored by `.env.*`; the real host, endpoint id and password appear in 0 tracked files → AC-2
- [x] `npm run db:deploy:hosted` → datasource line names the Neon host, applies `20261013214935_init` → AC-3
- [x] Neon SQL editor → 1 migration, `pg_trgm`, 2 GIN indexes, 9 CHECK constraints (same names as migration.sql) → AC-3
- [x] `npm run db:deploy:hosted` again → "No pending migrations to apply" → AC-3

## Demo data and the API on Neon (verified 2026-12-23)
Code covered: server/package.json (db:seed:hosted, dev:hosted)
- [x] `npm run db:seed:hosted` → "3 SLA policies, 3 users, 10 tickets, 20 comments" → AC-4
- [x] `dev:hosted` + client on :5173, log in as admin, tickets shown, comment added → comment found in Neon (21 comments), none from that hour in local `helpdeskpro` → AC-5
- [x] `npm run db:seed:hosted` again → Neon back to 20 comments, the test comment gone → AC-4
- [x] `.env.hosted` renamed → `db:deploy:hosted`, `db:seed:hosted`, `dev:hosted` each stop with "node: .env.hosted: not found", exit 9 → AC-6
- [x] `.env` missing `CLIENT_URL` → the hosted seed stops on env validation: the other variables really come from `.env` → AC-6
- [x] After more than 5 idle minutes, login through `dev:hosted` works, no manual action → AC-7

## Facts and docs (verified 2026-12-23)
Code covered: README.md, server/src/lib/prisma.ts (read only)
- [x] `SHOW max_connections` → 901 (API pool: 10, the `pg` default) → AC-8 (kept out of the README by choice)
- [x] README: section "Base de données hébergée" after "Variables d'environnement"; 3 rows in "Scripts" → AC-8
- [x] `npm run check` in `server/` → format, lint, typecheck, 56/56 tests, build green on local Postgres → AC-6
- [x] API pool size 10: `src/lib/prisma.ts` passes only `connectionString`, no pool options → value sourcing

## Automated tests already in the repo
- None for this feature: the spec's critical scenarios are manual. The existing 56 server tests prove local workflows are unchanged → AC-6

## Still for /test to lock
- Nothing durable: the hosted checks need a live Neon account and are not for CI.

## Acceptance-criteria coverage
- AC-1 Neon steps · AC-2 env file and leak check · AC-3 deploy, SQL editor, rerun · AC-4 seed and reset · AC-5 comment in Neon only · AC-6 missing file, env source, `npm run check` · AC-7 wake up · AC-8 README (trimmed: provider, region, version, limits, `max_connections` left out by the engineer's choice)
