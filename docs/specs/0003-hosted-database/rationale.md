# 0003. Hosted database: rationale

The decision record behind [index.md](index.md). Read by people and by `/architect` on update; `/develop` skips it.

## Context

The API runs on a PostgreSQL installed on the developer's laptop. The live demo (feature 4) needs a database on the internet that stays up and keeps its data. It will hold only the seed data: three demo accounts and ten tickets that interviewers click through and may change.

The deciding force is how the demo is used. A link goes into an application, and an interviewer may open it weeks later, with no traffic in between. A database that stops after a few idle days, and waits for someone to restart it by hand, turns that visit into a broken login. Cost matters too: this is a portfolio project, so a free plan is strongly preferred.

The existing code sets the remaining constraints. Prisma 7 talks to Postgres through `@prisma/adapter-pg` (the plain `pg` driver over TCP) and reads one `DATABASE_URL`; Prisma 7 dropped the separate `directUrl` for migrations. The first migration needs the `pg_trgm` extension and hand written CHECK constraints. Local Postgres and CI run version 18. Daily development, the test databases and CI must not change, and CI must keep holding no secrets (spec 0002). The users are in Morocco, so an EU region is closest.

## Options considered

### Option 1: Neon free plan

Managed Postgres only. On the free plan the compute sleeps after 5 minutes idle and wakes on the next query, typically in a few hundred milliseconds; the project, data and connection string stay the same (basis: Neon pricing page).

**Pros**:
- Never pauses the project, so the demo works weeks later with nothing to restart or keep alive.
- `pg_trgm` 1.6 supported; Frankfurt available; 1 GB storage and 100 CU hours a month are far above demo needs.
- Plain Postgres with direct and pooled connection strings, so the existing Prisma and `pg` setup works unchanged.

**Cons**:
- Only a 6 hour restore window and one manual snapshot on the free plan.
- The first query after idle waits for the wake up.
- Over quota, the compute stays suspended until next month.

### Option 2: Supabase free plan

A full backend platform (Postgres plus auth, storage, realtime), well known among employers.

**Pros**:
- Familiar name; Postgres with `pg_trgm` available; plain TCP connections work through its session pooler.
- Room to adopt its other services later.

**Cons**:
- "Free projects are paused after 1 week of inactivity", restored by hand in the dashboard. Without a keep alive ping every few days (something that must run with the URL as a secret somewhere, which CI must not hold), the demo breaks.
- No automatic backups and no point in time recovery on the free plan.
- Its auth, storage and realtime go unused: the app has its own auth, and live updates are planned over SSE from the API.
- The direct connection is IPv6 only on the free plan, so migrations from an IPv4 network go through the pooler.

### Option 3: Prisma Postgres free plan

The Prisma team's hosted Postgres, built to pair with Prisma ORM.

**Pros**:
- Wakes on demand like Neon; 2 GB storage; 12 hour point in time recovery.
- Made by the ORM's own team, documented for Prisma 7's single URL.

**Cons**:
- A cap of 200,000 operations a month (one SQL statement each); at the cap, queries stop until next month.
- `pg_trgm`, which the first migration creates, was not confirmed on its pages. A failed extension blocks every migration.
- Recommends a pooled URL for the app, with a different direct URL for migrations, which adds a second connection string.

### Option 4: Aiven free plan

A single node managed Postgres from a multi cloud provider.

**Pros**:
- Plain Postgres, 1 GB disk, backups included.

**Cons**:
- Free services "may" be powered off when idle, with no day threshold, and users report unexpected power offs. Fails the core requirement.
- 20 connections, no pooling; EU region and `pg_trgm` not confirmed.

## Rationale

The engineer leaned toward Supabase. However, the demo must answer after weeks without traffic, and Supabase's free plan pauses a project after one week idle; working around that needs a keep alive job holding the database secret outside CI, plus a dashboard restore whenever it fails. Neon meets the same need by design (sleep and wake on the next query) with nothing extra to run. Supabase would work, but at the cost of that keep alive machinery, and its distinguishing services go unused in this app (basis: the app's own auth in `server/AGENTS.md`).

Prisma Postgres was the close runner up: it also wakes on demand. It lost on two concrete risks: `pg_trgm` is unconfirmed while the first migration depends on it, and a hard monthly operation cap stops queries outright, which is harder to reason about than Neon's compute hours.

Within Neon, the API uses the direct connection rather than the pooled one. The `neon-postgres` skill routes web applications to the pooled URL, but that advice targets serverless hosts that open many short connections. This API is one long running process with its own pool of 10, and the direct URL also serves migrations, which must not go through a transaction pooler (basis: `neon-postgres` skill, migrations section). One URL fits Prisma 7's single `datasource.url` with no swapping.

The hosted URL lives in a gitignored `server/.env.hosted` loaded by `node --env-file`, the engineer's pick over pasting it in the shell each time. It works because Node's `process.loadEnvFile` does not overwrite a variable that is already set (tested below), so the existing `.env` loading in `prisma.config.ts` and `env.ts` needs no change. And a missing file stops the command before it connects, so a hosted script can never fall back to the local database (basis: config kept out of the code, twelve factor style). The engineer chose a permanent `dev:hosted` script over a one off command; the risk of writing junk into the demo is accepted, with a README warning and the seed as the reset.

## References

**Project sources**:
- `server/AGENTS.md`: Prisma 7 with `@prisma/adapter-pg`, the hand written `pg_trgm` and CHECK SQL, the app's own cookie session auth.
- `server/prisma.config.ts`, `server/src/config/env.ts`: `.env` loaded with `process.loadEnvFile`.
- `server/prisma/seed.ts`: wipes every table, then rebuilds the demo data, so it doubles as the reset.
- Spec [0002](../0002-quality-checks-ci/index.md): CI holds no secrets and runs `postgres:18`.
- `neon-postgres` skill (`.agents/skills/neon-postgres/`): direct connection for migrations, pooled for serverless web apps, free plan quota behavior.
- `prisma-cli` skill (`.claude/skills/prisma-cli/`): `migrate deploy` applies migrations without resetting.

**Practices & standards**:
- Run migrations over a direct connection, never through a transaction pooler.
- Keep config and secrets out of the code, in the environment (twelve factor app).
- Full TLS certificate verification (`sslmode=verify-full`) for a database reached over the internet.
- Least privilege database roles (deferred, see Follow-up in index.md).

**Links** (web verified on 2026-12-22):
- Neon pricing (free plan limits, scale to zero, restore window): https://neon.com/pricing
- Neon regions: https://neon.com/docs/introduction/regions
- Supabase pricing (free project pausing, no backups): https://supabase.com/pricing
- Supabase, connecting to Postgres (direct IPv6, poolers): https://supabase.com/docs/guides/database/connecting-to-postgres
- Prisma Postgres (operation cap, pooled and direct URLs): https://www.prisma.io/postgres
- Prisma config reference (single `datasource.url`, `directUrl` removed): https://www.prisma.io/docs/orm/reference/prisma-config-reference
- Aiven free plan: https://aiven.io/docs/products/postgresql/concepts/pg-free-tier

## Evidence

### Landscape check (2026-12-22)

| Provider | Idle on free plan | Works weeks later | `pg_trgm` | EU region | Restore on free |
|---|---|---|---|---|---|
| Neon | compute sleeps after 5 min, wakes on next query | yes | yes (1.6) | Frankfurt, London | 6 hour window |
| Supabase | project paused after 1 week, manual restore | no | listed | not confirmed | none |
| Prisma Postgres | wakes on next query; 200,000 operations a month cap | yes | not confirmed | Paris, Frankfurt | 12 hour PITR |
| Aiven | may power off, no threshold given | no | not confirmed | not confirmed | listed, no detail |

Not confirmed during the check: Neon's free plan direct connection limit (measured at build, AC-8), whether Neon offers Postgres 18 (checked at build, AC-1).

### Env loading test (Node v24.21.0, 2026-12-22)

- `.env` with `DATABASE_URL=from-dotenv`, `.env.hosted` with `DATABASE_URL=from-hosted`; `node --env-file=.env.hosted -e "process.loadEnvFile('.env'); console.log(process.env.DATABASE_URL)"` printed `from-hosted`.
- `node --env-file=missing.env -e "1"` printed `missing.env: not found` and exited with code 9.
