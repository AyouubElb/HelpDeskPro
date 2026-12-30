# 0010. Live demo: rationale

The decision record behind [index.md](index.md). Read by people and by `/architect` on update; `/develop` skips it.

## Context

> ⚠️ Premise note: a serverless host (one that starts the API when a request arrives, and stops it when idle) suits a demo, not work that must run all the time. Features 13 to 16 (live notifications, deadline alerts, automatic closing, live updates) would need a new hosting decision. They are on hold, so the demo should not pay for them today.

HelpDeskPro runs only on the developer's computer, with a hosted database in Frankfurt already prepared for the demo (spec 0003). The goal is a link in a portfolio. A visitor opens it once, perhaps after weeks without traffic, and decides in seconds whether the app works.

The developer set three limits: the first page within a few seconds, no cost, and no bank card. The repo is public, and its CI holds no secret (spec 0002), which must stay true.

The code adds its own forces. The session cookie is `SameSite=Strict`, so the browser sends it only when the page and the API belong to the same site, and two addresses under a shared host domain do not. Checking a password with bcrypt takes about a quarter of a second of processor time, which some free hosts forbid. The seed writes dates relative to the moment it runs, so the demo data gets old. It also gives the users new ids each time, which breaks the session of anyone logged in during a reset.

## Options considered

### Option 1: Vercel, one project with two services

One `vercel.json` at the root routes `/api` to Express and the rest to the React build. Both are built and released together.

**Pros**:
- One address, so the cookie, CORS and the origin check work without a change.
- Wakes in seconds, runs in Frankfurt, free, and can hold a release until the GitHub checks pass.
- Client and API change at the same moment.

**Cons**:
- Services is in beta, and its documentation shows no example with exactly Vite and Express.
- Serverless: no permanent process for later features.

### Option 2: Vercel, two linked projects

The client project passes `/api` to a second project that runs Express.

**Pros**:
- Uses only stable features.
- Each part can be released or rolled back alone.

**Cons**:
- Two projects to configure, and a short time when their versions differ.
- The API sits behind a second hop, so it may no longer see the visitor's real IP, which the login limit needs.

### Option 3: Railway, one classic server

Express runs all the time and also sends the React files.

**Pros**:
- Works like the developer's computer, and suits the later features.
- 5 dollars of free use each month, without a card.

**Cons**:
- No choice of region on the free plan, so each query may cross the ocean to reach Neon.
- The app stops for the rest of the month when the free use is spent.
- Express must be changed to serve the client.

### Option 4: Render, one classic server

The same idea on a well known host, in Frankfurt.

**Pros**:
- A normal server, with automatic deploys after the CI checks.

**Cons**:
- It sleeps after 15 minutes and takes "about one minute" to wake.
- The free plan has no step before a deploy, so migrations would have to run at startup.

## Rationale

The first visit decides. Render's one minute wake up breaks the main requirement, and avoiding it needs an outside service that calls the app all day. Railway wakes faster, but the region is not a choice on its free plan, and one page of this app makes several queries, each paying the distance to Frankfurt. Vercel meets the speed, the price and the region together. Northflank was left out because it asks for a card, and Cloudflare because its free plan allows 10 ms of processor time per request, far below one password check.

Between the two Vercel setups, one project was chosen because it keeps the whole system simple: one address, one release, one set of variables. The beta is the real risk. It is limited in two ways: the first build slice tests exactly this part, and Option 2 is ready with almost the same code. The engineer first asked whether Vercel can run a server at all. It can: an Express app runs there as one function, and `app.listen` is supported.

**Migrations in the build.** The new code must find its columns, so the database changes first. Doing it by hand already exists (`db:deploy:hosted`), but forgetting it once breaks the demo. The cost is that the migration runs before the GitHub checks end, which the "add first, remove later" rule covers.

**Direct database URL, not the pooled one.** Spec 0003 suggested Neon's pooler for a serverless host, because such hosts can open many short connections. Here one running copy serves many requests, each copy opens at most 10 connections, and Neon accepts 901 (measured in spec 0003). Migrations need the direct URL anyway, and Prisma 7 reads only one, so two URLs would add settings for no gain. The runner up is the pooled URL for the API with a second variable for migrations.

**`attachDatabasePool`.** When the API is paused between visits, an open connection can die without the API noticing, and the next visitor gets an error. This function keeps the copy awake just long enough to close idle connections. The runner up, a short idle timeout alone, does not work reliably because timers stop while the API is paused.

**Fixed user ids rather than a check on each request.** The session holds the user's id. Keeping the id the same across resets solves the problem in the seed alone. Looking up the user on every request would also work, but adds a query to each call; user management (feature 17) will need it for its own reasons.

**`noindex` as a header in `vercel.json`.** It covers the pages and the API docs in one place, and concerns only the demo. A tag in `index.html` would miss the docs and follow every other install.

**Choices the engineer made over the recommendation.** The reset stays manual instead of nightly, there is no notice about real data, and the README stays in French only. Each is easy to change later, and the first two are listed as tradeoffs.

## Evidence

### Hosting check (2026-12-30, from the hosts' own pages)

| Host | Free, no card | Idle behavior | Region on the free plan |
|---|---|---|---|
| Vercel Hobby | free; card not stated in the docs | after 2 weeks idle, the first start takes "at least 1 second longer than usual" | one region; `fra1` exists |
| Railway Free | 5 dollars of use a month, no card | sleeps after 5 to 10 minutes, wakes on the next request | no choice |
| Render Free | 750 hours a month; card not stated | sleeps after 15 minutes, "about one minute" to wake | Frankfurt exists |
| Northflank Sandbox | asks for a payment method | never sleeps | not stated |
| Cloudflare Workers Free | 100,000 requests a day | none | everywhere, but 10 ms of processor time per request |
| Koyeb | pages could not be read | unknown | unknown |

Vercel Hobby limits: 4 hours of active processor time, 360 GB hours of memory and 1 million calls a month, 300 seconds per request, 100 deploys a day.

Not confirmed by the documentation, so checked during the build: that no card is asked, that Hobby accepts `fra1`, that Hobby can wait for GitHub checks, how Vercel orders the build command and the Express build, and that Swagger's files are included.

### Address check (2026-12-30)

`helpdeskpro.vercel.app` is held by another project that Vercel blocked (451), and `helpdesk-pro.vercel.app` is in use. `help-desk-pro`, `helpdeskpro-demo` and `helpdeskpro-app` answered 404, so they looked free.
