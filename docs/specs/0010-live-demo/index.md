# 0010. Live demo: client and API on Vercel, one address

**Date**: 2026-12-30
**Status**: In Progress

## Summary

The app goes online at `https://helpdeskpro-demo.vercel.app`, on Vercel's free plan, next to the Neon database in Frankfurt. The React pages and the Express API share this one address, so the login cookie keeps working as it is. A push to `main` applies the new migrations and builds the new version, which goes online only once the GitHub checks are green. You reset the demo data by hand with the script you already have.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As a visitor, I want to open one link and try the app in a few seconds, so that I see it working without installing anything.
- As the developer, I want a push to `main` to update the demo safely, so that the link always shows my latest working version.
- As the developer, I want the link to look finished when I share it, so that people want to open it.

**Acceptance criteria**:
- **AC-1**: One address. `https://helpdeskpro-demo.vercel.app` serves the client over HTTPS, and the same address under `/api` serves the API. Opening or reloading a deep link such as `/tickets?status=open` or `/tickets/<id>` shows that page, not a 404. An unknown path under `/api` still answers with the API's own JSON 404.
- **AC-2**: Login works. Both demo buttons and the normal form log in. The `access_token` cookie is `HttpOnly`, `Secure` and `SameSite=Strict`. The dashboard, the ticket list, a new comment and logout work, and the comment is stored in Neon.
- **AC-3**: Speed. After at least 15 minutes with no visitor, the login page is visible in 5 seconds or less, and a demo login then succeeds without an error or a second try. The measured times are written in `verify.md`.
- **AC-4**: Region. The API runs in Frankfurt (`fra1`), the same city as Neon.
- **AC-5**: Migrations. Each production build runs `prisma migrate deploy` against Neon before the new version goes online. With nothing pending, it changes nothing. If it fails, the build fails and the old version stays online.
- **AC-6**: Release. A push to `main` starts a deploy. The new version takes over the address only when the three GitHub jobs `server`, `client` and `e2e` are green. When one is red, visitors keep the old version. (If the free plan refuses this setting, see *Failure handling*.)
- **AC-7**: Only `main`. A push to any other branch, including one with a `/` in its name such as `dependabot/...`, creates no deploy.
- **AC-8**: Secrets. `DATABASE_URL` and `JWT_SECRET` exist only in Vercel, as Secret variables for the Production environment. `JWT_SECRET` is a new random value, not the local one. No tracked file contains the Neon host, the password or the secret, and GitHub Actions still holds no secret.
- **AC-9**: Visitor address. The API sees each visitor's real IP address: the request log line shows it, and a fake `X-Forwarded-For` header sent by the visitor does not change it. The login limit (10 failed tries in 15 minutes) therefore blocks one visitor, not everybody.
- **AC-10**: Reset while in use. The three demo users keep the same ids each time the seed runs. A visitor logged in before `npm run db:seed:hosted` can still add a comment after it, without logging in again.
- **AC-11**: API docs. `/api/docs` shows the full Swagger page online, with its styles, and `/api/docs.json` answers.
- **AC-12**: Hidden from search. Every response, pages and API, carries `X-Robots-Tag: noindex`.
- **AC-13**: Link card. The page has a French description and the Open Graph tags (the title, sentence and image that LinkedIn or WhatsApp show for a link). The image is a 1200 by 630 view of the login page, and opens at its full address.
- **AC-14**: README. The demo link is at the top of the French README, and a short section says how the demo is deployed, which variables it needs and how to reset it. The GitHub repository's website field holds the link.
- **AC-15**: Local work unchanged. `npm run dev`, `npm run check` in both packages, `npm run test:e2e` and the CI workflow work as before, and `npm run db:seed` still ends by itself.

## Decision

**Chosen option**: Option 1: one Vercel project with two services

Host both packages in one Vercel project on the free Hobby plan, described by a `vercel.json` at the repo root: a `client` service and a `server` service behind one address, in Frankfurt.

**Implementation skills**: `vercel-services` (`vercel/vercel-plugin`, `.claude/skills/vercel-services/`) · `vercel-functions` (`vercel/vercel-plugin`, `.claude/skills/vercel-functions/`) · `neon-postgres` (`neondatabase/agent-skills`, `.agents/skills/neon-postgres/`) · `prisma-cli` (`prisma/skills`, `.claude/skills/prisma-cli/`)

## Feature design

**Data model**: no change and no migration. The seed gives the three users fixed ids.

**`vercel.json`** (repo root, new):

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "regions": ["fra1"],
  "git": { "deploymentEnabled": { "**": false, "main": true } },
  "services": {
    "client": {
      "root": "client",
      "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
    },
    "server": {
      "root": "server",
      "entrypoint": "src/server.ts",
      "buildCommand": "npm run db:generate && npm run db:deploy",
      "functions": {
        "src/server.ts": { "includeFiles": "server/node_modules/swagger-ui-dist/*.{css,js,png}" }
      }
    }
  },
  "rewrites": [
    { "source": "/api/(.*)", "destination": { "service": "server" } },
    { "source": "/(.*)", "destination": { "service": "client" } }
  ],
  "headers": [{ "source": "/(.*)", "headers": [{ "key": "X-Robots-Tag", "value": "noindex" }] }]
}
```

- A **service** is one app inside the project. The outer `rewrites` choose the service, in order, and keep the path: `/api/tickets` reaches Express as `/api/tickets`. The `rewrites` inside `client` send every page address to `index.html`, where React Router takes over; real files (scripts, images) come first.
- `entrypoint` is needed: Vercel would find `src/app.ts` by itself, but that file has no default export. `src/server.ts` calls `app.listen`, which Vercel supports.

**Code changes**:

| File | Change |
|---|---|
| `server/src/lib/prisma.ts` | Create the `pg` `Pool` (the set of open database connections) here, with `idleTimeoutMillis: 5000`, call `attachDatabasePool(pool)` from `@vercel/functions`, then `new PrismaPg(pool, { disposeExternalPool: true })` |
| `server/package.json` | Add `pg` and `@vercel/functions`, plus `@types/pg` for development |
| `server/src/app.ts` | `app.set('trust proxy', 1)` when `NODE_ENV` is `production`: Express then reads the visitor's IP from the header that Vercel writes |
| `server/prisma/seed.ts` | A fixed, valid UUID for each of the three users |
| `client/index.html` | Description, Open Graph tags, `twitter:card` |
| `client/public/og.png` | The link card image (the folder is new) |
| `README.md` | See AC-14; also correct the sentence saying that only the three `*:hosted` scripts touch Neon |

**Interface surface**: no API route is added or changed.

| Address | Method | Served by | Auth | Key errors |
|---|---|---|---|---|
| `/api/*` | all existing | `server` service (Express) | as today | as today |
| `/api/docs`, `/api/docs.json` | GET | `server` service | public | none |
| every other path | GET | `client` service | public files | none, React shows its own not found page |

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| server, build and run | `DATABASE_URL` | Vercel variable, Production, Secret: the same direct Neon URL as `server/.env.hosted` |
| server, run | `JWT_SECRET` | Vercel variable, Production, Secret: new, from `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| server, run | `CLIENT_URL` | Vercel variable, Production: `https://helpdeskpro-demo.vercel.app` |
| server, run | `NODE_ENV` | `production`, set by Vercel at run time. Never add it by hand: the build would then skip development packages, and it needs `prisma` |
| server, run | `PORT` | default 3000 in `env.ts`; Vercel handles the listening |
| client, build | `VITE_API_URL` | Vercel variable, Production: `/api` (same address, so no host) |
| client, build | `VITE_DEMO_LOGIN` | Vercel variable, Production: `true` |
| login limit, log line | visitor IP | `req.ip`, from `X-Forwarded-For`, which Vercel overwrites on each request |
| seed | user ids | constants in `seed.ts` |
| link card | title, sentence | title: `HelpDeskPro`; sentence: "Le registre du support : chaque demande, son agent, son échéance." (the login page's own sentence) |
| link card | image and page address | `https://helpdeskpro-demo.vercel.app/og.png` and `https://helpdeskpro-demo.vercel.app/`, written in full since these tags need absolute addresses |
| release | the three checks | GitHub Actions jobs `server`, `client`, `e2e` |

**Key invariants**:
- The client and the API stay on one address. Two `vercel.app` addresses count as two sites, and the `SameSite=Strict` cookie would not be sent.
- The database is written by a deploy only through `migrate deploy`. The seed never runs in a build.
- The migration runs in the build, so **before** the checks finish and before the new version is online. A migration must therefore also suit the version already running: add first, remove in a later release.
- `DATABASE_URL` stays the direct one (no `-pooler`), for the migrations and the API.
- No secret in the repo or in GitHub Actions.

**Failure handling**:
- **The Services beta does not fit** (slice 1 cannot serve both parts): use Option 2 in [rationale.md](rationale.md), two linked projects, and update this spec first.
- **Vercel does not build `src/server.ts` correctly** (types, `.js` imports or the generated Prisma client): add `npm run build` to `buildCommand` and set `entrypoint` to `dist/server.js`. If the client is generated too late, move `npm run db:generate` to an `installCommand` after `npm ci`.
- **`NODE_ENV` is not `production` at run time** (the cookie has no `Secure`): add the variable, with `installCommand` set to `npm ci --include=dev`.
- **Swagger has no styles** (its files come from `node_modules`, and Vercel leaves out what the code does not import): `functions` in the `server` service packs them with `includeFiles`, a path written from the repo root. Copying them to `server/public/` does not work: Vercel ignores that folder for a service.
- **The free plan refuses to wait for GitHub checks**: deploy at each push instead, note it in `verify.md`, and run `npm run check` before pushing. No deploy from GitHub Actions, since that needs a secret there.
- **A migration fails**: the old version stays online. Follow the repair steps of spec [0003](../0003-hosted-database/index.md), then push again.
- **A bad version is online**: use "Instant Rollback" in the Vercel dashboard, then fix. It does not undo a migration.
- **The free limits are passed**: Vercel pauses the feature for up to 30 days. Expected use is far below them.
- **The name `help-desk-pro` was refused** at the import (Vercel gave `help-desk-pro-rho`): the address is `helpdeskpro-demo.vercel.app`, set under Settings, Domains.

**Security model**:
- Anyone with the link can log in as the admin or an agent and change the demo data. This is the purpose of the demo. It must never hold real data.
- The rights of each role do not change. There is no user management, so a visitor cannot change a password or lock others out.
- Neon and Vercel accounts: only you, with two factor login.
- The API still connects as the owner of the database (accepted in spec 0003), because the build needs it for migrations.
- The login limit is counted in memory by each running copy of the API. It slows an attack but is not exact, which is enough here since the passwords are public.

**Configuration required** (Vercel, Production only): `DATABASE_URL`, `JWT_SECRET`, `CLIENT_URL`, `VITE_API_URL`, `VITE_DEMO_LOGIN`. Nothing new in `env.ts` or the `.env.example` files.

**Critical test scenarios** (by hand in a browser and with `curl`, once online; AC-10 is also a candidate for `/test`):
- Happy path: open the link in a private window, click the Agent button, open a ticket, comment, reload, log out. Verifies **AC-1**, **AC-2**.
- Wake up: wait 15 minutes, then time the first page and the login. Verifies **AC-3**.
- Red check: push a throwaway failing test to `main`, see the old version stay, then revert. Verifies **AC-6**.
- Wrong visitor address: send a login with a fake `X-Forwarded-For`, and read the log line. Verifies **AC-9**.
- Reset: log in, run `db:seed:hosted`, add a comment. Verifies **AC-10**.
- Permission: as the agent, a request to assign a ticket still gets 403. Verifies **AC-2**.

## Build plan

Tracer Bullet: the first slice puts the whole chain online, browser to API to Neon, and tests the beta at once. The next ones make it safe, then ready to share.

**Slice 1: the app online, end to end**
1. [x] Server: the attached pool in `prisma.ts`, its packages, and `trust proxy`. Run the server checks, and see that `npm run db:seed` still ends by itself. Satisfies **AC-9**, **AC-15**.
2. [x] Write `vercel.json`. Try it on your computer with `npx vercel dev --local`: the login page, a deep link and `/api/docs.json`. If this command does not work on Windows, go to the next step. Satisfies **AC-1**, **AC-4**, **AC-12**.
3. [x] In Vercel (your steps): create the account with GitHub and two factor login, on the Hobby plan and without a card. Commit and push, then import the repo as `help-desk-pro`. On the import screen, before the first deploy, enter the five variables; keep them for Production only. Satisfies **AC-1**, **AC-8**.
4. [x] First deploy: read the build log (Prisma client, "No pending migrations"), then run the happy path. Apply the matching fallback if a part fails. Satisfies **AC-1**, **AC-2**, **AC-5**.
5. [x] Check the region, the cookie, the visitor IP in the log, Swagger and the `noindex` header. Satisfies **AC-2**, **AC-4**, **AC-9**, **AC-11**, **AC-12**.

**Slice 2: safe releases and reset**

6. [ ] In Vercel, under Deployment Checks, require the GitHub jobs `server`, `client` and `e2e`. Prove it with the red check scenario. Satisfies **AC-6**.
7. [ ] Push a throwaway branch named `test/no-deploy`, see that no deploy starts, then delete it. Satisfies **AC-7**.
8. [ ] Fixed user ids in the seed, then the reset scenario on Neon. Satisfies **AC-10**.
9. [ ] Search the tracked files for the real host, password and secret. Measure the wake up time. Satisfies **AC-3**, **AC-8**.

**Slice 3: ready to share**

10. [ ] The link card: tags in `index.html` and `client/public/og.png`, taken from the login page at 1200 by 630. Check it with a link preview tool. Satisfies **AC-13**.
11. [ ] The README changes and the repository's website field. Satisfies **AC-14**.
12. [ ] Run every local check one last time. Satisfies **AC-15**.

## Consequences

**Positive**:
- One link shows the real app, with the real API and database, for free.
- The client and the API always change together, so they never disagree about a new field.
- No new secret in GitHub, and no change to the CI workflow.

**Negative / tradeoffs**:
- Services is a beta: Vercel may change its settings. The rest of the code does not depend on it.
- You reset by hand. After some weeks without a reset, every open ticket is late and the chart is empty, and what a visitor typed stays visible. Run `npm run db:seed:hosted` before you share the link.
- The login page has no warning about real data, by choice. Somebody could type personal details, which stay until the next reset.
- If a check fails after a push with a migration, the database is already changed while the old version still runs. This is why migrations add first.
- The API starts and stops with the visits. Live notifications and background jobs (features 13 to 16) need a new hosting decision.
- The first visit after a long quiet time is a little slower.
- `@vercel/functions` is one package tied to the host. It does nothing elsewhere.

**Neutral**:
- The Hobby plan is for personal, non commercial use, which a portfolio is.
- Vercel keeps the request logs for one hour on this plan, so look up an error reference ("réf.") soon after it happens.
- Spec 0003 suggested the pooled Neon URL for a serverless host. This spec keeps the direct one, see [rationale.md](rationale.md).

## Follow-up

- [ ] `vercel-services` and `vercel-functions` are not yet in root `AGENTS.md` `## Agent skills`. Snyk rated `vercel-functions` "Critical"; I read through its links and commands and found only Vercel's documentation and code examples. The Vercel MCP server belongs on the `Declined:` line.
- [ ] `server/AGENTS.md` should record, once built: the migration rule (add first, remove later), the fixed user ids, `trust proxy`, and that a push to `main` changes Neon.
- [ ] A nightly automatic reset, if resetting by hand becomes a burden. Vercel can run a scheduled task.
- [ ] The API's security headers (helmet) do not cover the client pages. Add them in `vercel.json` if the app ever holds real data.
- [ ] A tab icon for the client: there is none today.
- [ ] The checks of spec 0009 that need a real phone, Firefox, Safari or a screen reader can be done once the demo is online.
