# 0003. Hosted database: Neon Postgres in Frankfurt for the demo

**Date**: 2026-12-22
**Status**: In Progress

## Summary

The live demo gets its own managed PostgreSQL on Neon's free plan, in Frankfurt. Neon puts an idle database to sleep and wakes it on the next query in a few hundred milliseconds, so the demo link still works weeks later with no traffic (Supabase's free plan pauses an idle project after a week). Daily development, tests and CI stay on local Postgres. You reach Neon only through three npm scripts that read a gitignored `server/.env.hosted` file: one applies the migrations, one loads (or resets) the demo data, and one runs your local API against Neon.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As the developer, I want the demo to run on a managed database that stays up and keeps its data, so that the live demo (feature 4) has a real database behind it.
- As the developer, I want to apply migrations and reset the demo data with one command each, so that the hosted database never drifts from the code.
- As an interviewer, I want the demo to answer even when nobody has used it for weeks, so that the link I was sent simply works.

**Acceptance criteria**:
- **AC-1**: Neon project. A Neon project on the free plan exists in region `aws-eu-central-1` (Frankfurt), on Postgres 18 if Neon offers it, else 17. It holds a database named `helpdeskpro`, owned by the project's owner role.
- **AC-2**: The secret file. `server/.env.hosted` holds exactly one line, `DATABASE_URL=`, set to Neon's direct connection string (the host has no `-pooler` part) for database `helpdeskpro`, with `?sslmode=verify-full` as its only query parameter. `git check-ignore server/.env.hosted` reports it as ignored (the existing `.env.*` rule), and no tracked file contains the Neon host or password.
- **AC-3**: Migrations. `npm run db:deploy:hosted` in `server/` applies every migration in `prisma/migrations/` to Neon, including the `pg_trgm` extension, its GIN indexes and the CHECK constraints. A second run reports no pending migration. It never drops or resets data.
- **AC-4**: Demo data. `npm run db:seed:hosted` fills Neon with the demo data (the SLA policies, 1 admin, 2 agents, 10 tickets, 20 comments). Running it again wipes and rebuilds the same data: this is the demo reset.
- **AC-5**: The API on Neon. `npm run dev:hosted` starts the local API against Neon. With the client on `:5173`, logging in as `admin@helpdeskpro.ma` shows the demo tickets. A comment added there exists in Neon and not in the local `helpdeskpro` database.
- **AC-6**: Isolation. The three hosted scripts take `DATABASE_URL` from `server/.env.hosted`, which wins over `.env`; every other variable still comes from `.env`. If `.env.hosted` is missing, each script stops with an error before connecting anywhere. `npm run dev`, `npm test`, `npm run test:e2e` and CI keep using local Postgres, unchanged. No hosted script runs `migrate dev`, `migrate reset` or `db:reset`.
- **AC-7**: Wake up. After the Neon compute has slept (more than 5 minutes without a query), the next login through `dev:hosted` succeeds with no manual action.
- **AC-8**: README. The French README gains a section "Base de données hébergée" (after "Variables d'environnement") with: provider, region and Postgres version; how to create `server/.env.hosted` (which connection string to copy, the `sslmode=verify-full` change); the three scripts and what each does; a warning that `dev:hosted` writes to the live demo and that `db:seed:hosted` resets it; the free plan limits (1 GB storage, 100 CU hours a month, sleep after 5 minutes, wake in a few hundred ms, compute suspended until next month when over quota); the 6 hour restore window; the measured `max_connections` next to the API pool size (10). The "Scripts" table lists the three new scripts.

## Decision

**Chosen option**: Option 1: Neon free plan, direct connection, scripts with a gitignored env file

Host the demo database on Neon (Frankfurt, free plan), reached by a direct connection string kept in `server/.env.hosted` and used only through three npm scripts, while every other workflow stays on local Postgres.

**Implementation skills**: `neon-postgres` (`neondatabase/agent-skills`, `.agents/skills/neon-postgres/`) · `prisma-cli` (`prisma/skills`, `.claude/skills/prisma-cli/`)

## Feature design

**Data model**: no change. The existing migrations and seed move to Neon as they are.

**Interface surface** (npm scripts in `server/package.json`, no HTTP endpoint changes):

| Script | Command | Does |
|---|---|---|
| `db:deploy:hosted` | `node --env-file=.env.hosted node_modules/prisma/build/index.js migrate deploy` | Applies pending migrations to Neon. Never resets. |
| `db:seed:hosted` | `node --env-file=.env.hosted node_modules/prisma/build/index.js db seed` | Wipes and reloads the demo data on Neon. |
| `dev:hosted` | `tsx watch --env-file=.env.hosted src/server.ts` | Runs the local API against Neon. |

- Why `node --env-file` in front of the Prisma CLI: it is built into Node, works the same in PowerShell, Git Bash and CI, and fails (exit 9, "not found") when the file is missing. `node_modules/prisma/build/index.js` is the CLI entry that `npx prisma` runs.
- Why it is safe with the existing code: `prisma.config.ts` and `src/config/env.ts` call `process.loadEnvFile('.env')`, which does not overwrite a variable that is already set (checked on Node 24, 2026-12-22). So `DATABASE_URL` from `.env.hosted` wins and the rest still comes from `.env`.
- `prisma db seed` runs `tsx prisma/seed.ts` as a child process that inherits the environment. The seed connects through `src/lib/prisma.ts`, so it uses the Neon URL too.
- If `tsx watch` refuses `--env-file`, use `node --env-file=.env.hosted --watch --import tsx src/server.ts` instead (same effect).

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| all three scripts | `DATABASE_URL` | `server/.env.hosted`, loaded by `--env-file` |
| `dev:hosted`, `db:seed:hosted` | `JWT_SECRET`, `CLIENT_URL`, `PORT`, `NODE_ENV` | `server/.env` (not overridden) |
| `db:deploy:hosted` | the schema | `server/prisma/migrations/` |
| `db:seed:hosted` | demo rows and passwords | `server/prisma/seed.ts` (passwords already public in the README "Comptes de test") |
| README facts | region, Postgres version | Neon console, `SHOW server_version;` |
| README facts | `max_connections` | `SHOW max_connections;` in the Neon SQL editor |
| README facts | storage, CU hours, sleep, restore window | Neon pricing page, checked 2026-12-22 |
| README facts | API pool size 10 | `pg` Pool default (`src/lib/prisma.ts` passes no pool options) |

**Key invariants**:
- The hosted URL is always the direct one (no `-pooler`): `migrate deploy` takes a lock that a transaction pooler breaks, and the API keeps its own pool.
- Only `migrate deploy` ever runs against Neon. Schema changes are made locally with `db:migrate`, committed, then deployed.
- The hosted URL lives only in `server/.env.hosted` (and, from feature 4, in the API host's secret settings). Never in a tracked file, never in CI.
- `src/lib/prisma.ts`, `prisma.config.ts`, `src/config/env.ts` and the CI workflow stay unchanged.

**Failure handling**:
- A migration fails on Neon: `migrate deploy` stops and marks it failed in `_prisma_migrations`. Fix the cause, mark it with the one off command `node --env-file=.env.hosted node_modules/prisma/build/index.js migrate resolve --rolled-back <name>` (or `--applied` if its SQL did run), then deploy again. No script for this: it is rare and should be deliberate.
- `.env.hosted` missing or mistyped: Node stops with "not found" before anything connects.
- Neon asleep: the first query waits while it wakes; nothing to handle in code.
- Over the free quota: connections fail with SQLSTATE `53000` until next month (or a plan change). The API returns its usual 500.
- Demo data broken by visitors or by `dev:hosted`: run `npm run db:seed:hosted`.

**Security model**:
- Only you have access to the Neon account. Turn on two factor login there.
- The API connects as the owner role (it can change tables). This is accepted for demo data you can rebuild; a least privilege role is a follow up.
- TLS with full certificate checks (`sslmode=verify-full`): the driver checks that the server really is Neon. Neon's certificate comes from a public authority that Node already trusts.
- If the URL leaks: reset the role's password in the Neon console, update `.env.hosted`, and from feature 4 on, the host's secret.

**Configuration required**:
- `server/.env.hosted` (new, gitignored, one line): `DATABASE_URL` for Neon. No new variable in `env.ts` or `.env.example`; the README section explains the file.

**Critical test scenarios** (manual, run once during `/check verify`; nothing here needs automated tests):
- Happy path: deploy, seed, `dev:hosted`, log in as admin, see the tickets, add a comment, confirm it is in Neon and not local. Verifies **AC-3**, **AC-4**, **AC-5**.
- Failure case: rename `.env.hosted` and run each script; each exits with "not found" and touches nothing. Verifies **AC-6**.
- Rerun: `db:deploy:hosted` twice (second says nothing to apply); `db:seed:hosted` after edits (data back to the seed). Verifies **AC-3**, **AC-4**.
- Wake up: leave Neon idle for over 5 minutes, then log in. Verifies **AC-7**.
- Leak check: `git check-ignore server/.env.hosted`, then `git grep -i "neon.tech"` returns nothing. Verifies **AC-2**.

## Build plan

Tracer Bullet: the first slice is the thinnest real thread, laptop to Neon to applied schema, then the data and the API go over it, then the facts get written down.

1. In the Neon console (your steps): create an account with two factor login, a project in `aws-eu-central-1` on Postgres 18 (else 17), and a database `helpdeskpro`. Copy the direct connection string for that database, replace its query part with `?sslmode=verify-full`, and save it as the single line of `server/.env.hosted`. Satisfies **AC-1**, **AC-2**.
2. Add `db:deploy:hosted` to `server/package.json` and run it. Check in the Neon SQL editor that `_prisma_migrations` lists every migration and `pg_trgm` is installed; run it again and see nothing pending. Rename `.env.hosted` and confirm the script fails with "not found". Satisfies **AC-3**, **AC-6**.
3. Add `db:seed:hosted` and `dev:hosted`, run the seed, start `dev:hosted` and the client, log in as the admin, see the tickets, add a comment, and check it is in Neon and not local. Rerun the seed and see the comment gone. Satisfies **AC-4**, **AC-5**, **AC-6**.
4. Measure: run `SHOW server_version;` and `SHOW max_connections;` in the Neon SQL editor. Leave Neon idle over 5 minutes and log in again through `dev:hosted`. Satisfies **AC-7**, feeds **AC-8**.
5. Write the README section "Base de données hébergée" and add the three scripts to the "Scripts" table. Satisfies **AC-8**.
6. Confirm nothing else moved: `npm run check` in `server/` passes against local Postgres, `git status` does not list `.env.hosted`, and `git grep -i "neon.tech"` finds nothing. Satisfies **AC-2**, **AC-6**.

## Consequences

**Positive**:
- The demo has a real managed database that survives weeks idle, with no keep alive job.
- Dev, tests and CI do not change, so nothing about daily work or the 0001 and 0002 setups moves.
- The demo reset is the existing seed, nothing new to maintain.

**Negative / tradeoffs**:
- `dev:hosted` makes it easy to write test data into the live demo by mistake (you chose the permanent script over a one off command). The README warns, and `db:seed:hosted` repairs it.
- The owner role means an injection bug could drop tables. Low risk (Prisma uses bound parameters) and demo data only, but not least privilege.
- Free plan limits: 1 GB storage, 100 CU hours a month. Going over suspends the compute until next month (Postgres error SQLSTATE `53000`). Demo traffic is far below this.
- Only a 6 hour restore window, no scheduled backups. Acceptable because the seed rebuilds everything.
- The first request after 5 idle minutes waits a few hundred ms while Neon wakes.
- The connection string differs from what Neon's console shows: `verify-full` replaces Neon's default, which makes the certificate check explicit, and the `channel_binding` parameter is dropped, since full certificate checks already stop a man in the middle. If the connection fails on the certificate, this is the first place to look.

**Neutral**:
- Feature 4 (Live demo) inherits constraints: host the API in Frankfurt; keep it a long running server (a serverless host should switch the app to Neon's pooled URL instead); give the host the same direct `DATABASE_URL` as a secret; automate `migrate deploy` in its release step.
- If Neon only offers Postgres 17, the demo runs one major version behind local and CI (18). The migrations are plain SQL that both accept; the README states the version.

## Follow-up

- [ ] `neon-postgres` (installed 2026-12-22 in `.agents/skills/`, linked for Claude Code) is not yet in root `AGENTS.md` `## Agent skills`; it belongs there (database work reaches the whole server). Note with it: the skills installer showed a Snyk rating of "Critical, 4 issues". The content read clean, and the likely triggers are its lines telling the agent to fetch the parent `neon` skill from a URL and to install the Neon CLI. Neither is needed for this project; do not follow them.
- [ ] `server/AGENTS.md` should list the three hosted scripts under Commands and the rule "only `migrate deploy` runs against Neon, through the direct URL" under Gotchas (`/sync` owns both).
- [ ] Least privilege app role on Neon (the API only reads and writes rows, migrations run as owner). Worth doing if the demo ever holds data you cannot rebuild.
- [ ] Feature 4: run `migrate deploy` automatically on release, host in Frankfurt, and decide whether a scheduled demo reset is needed.
- [ ] Neon free plan facts were checked on 2026-12-22. Check them again if Neon changes its plans, since the choice rests on "never pauses".
