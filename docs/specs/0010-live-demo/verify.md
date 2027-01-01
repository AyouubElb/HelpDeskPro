# Verify: live demo · spec 0010 · updated 2027-01-01
_Steps derived from spec 0010 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

A ticked box was run and seen passing by the date of its section. Address: https://helpdeskpro-demo.vercel.app

The feature was closed on 2027-01-01. The boxes still empty were left open by choice, not seen failing, except `vercel dev --local`, which does not start on this computer.

## The app online, end to end (verified 2026-12-31)
Code covered: vercel.json, server/package.json, server/package-lock.json, server/src/app.ts, server/src/lib/prisma.ts

On this computer:
- [x] Format, lint, types, 47 unit tests and 145 integration tests of the server → pass → AC-15
- [x] `npm run db:seed` → ends by itself, about 1 second after its last message → AC-15
- [x] The API in production mode, 11 wrong logins from one address, each with a different fake address in front → the log shows the real address, the 11th gets 429; another address still gets 401 → AC-9
- [x] `vercel.json` against Vercel's official schema → valid
- [ ] `npx vercel dev --local` → does not start on this Windows computer (symbolic links are refused); the live checks below replace it

On the live site:
- [x] `/`, `/tickets?status=open` and `/tickets/123` opened directly → the client page, not a 404 → AC-1
- [x] `/api/nope` → the API's own JSON 404 → AC-1
- [x] Login as an agent, dashboard, ticket list, logout → work → AC-2
- [x] Session cookie → `HttpOnly`, `Secure`, `SameSite=Strict` → AC-2
- [x] Agent button in a private window, a comment, reload → the comment is still there → AC-2
- [x] An agent assigns a ticket → 403; a request from another site → 403 → AC-2
- [x] Admin button → logs in → AC-2
- [ ] The normal form with an email and a password → logs in → AC-2
- [x] `x-vercel-id` of the API answers → `fra1` → AC-4
- [x] Build log → "No pending migrations to apply" → AC-5
- [x] Login line in the Vercel log → the visitor's real address → AC-9
- [ ] Login on the live site with a fake `X-Forwarded-For` → the log still shows the real address → AC-9
- [x] `/api/docs/` → its style and both scripts arrive with the right types; `/api/docs.json` answers → AC-11
- [x] Pages and API answers → `X-Robots-Tag: noindex` → AC-12
- [x] GitHub checks `server`, `client` and `e2e` on the deployed version → green → AC-15
- [x] The Neon host and password in the tracked files → not found → AC-8

## Safe releases and reset (started 2027-01-01)
Setting covered: Vercel Deployment Checks on the GitHub jobs `server`, `client` and `e2e`

- [x] Push to `main` with green checks → Vercel's build is ready first, waits for the three checks, then goes online → AC-6
- [x] Push to `main` with a failing client test → Vercel reports "Checks for Deployment have failed" and the address still serves the old version; after the revert, the clean version goes online → AC-6
- [x] Push of the branch `test/no-deploy` → the GitHub checks start, Vercel creates no deploy → AC-7
- [x] Neon host and password, and the local `JWT_SECRET`, in the tracked files and in the whole Git history → not found → AC-8
- [x] Every `JWT_SECRET` value in the tracked files → only examples and test values. The live one exists only in Vercel, so it cannot be searched from here → AC-8
- [x] GitHub Actions → 0 secrets, 0 variables → AC-8
- [ ] After at least 15 minutes with no visitor → the login page in 5 seconds or less, then a demo login on the first try → AC-3
- AC-10 (open sessions survive a reset): dropped on 2027-01-01, this is a demo with no real users

## Ready to share (started 2027-01-01)
Code covered: client/index.html, client/public/og.png, README.md

- [x] `/og.png` at its full address → the 1200 by 630 image, identical to the file in the repo → AC-13
- [x] The live page → holds the description and the Open Graph tags → AC-13
- [ ] The link in LinkedIn's Post Inspector or in a WhatsApp message → the notebook, the title and the sentence → AC-13
- [x] README → the demo link at the top, the deploy section, the variables, the reset, no password → AC-14
- [x] Every local check again: format, lint, types and build in both packages, 47 unit, 145 integration and 145 client tests, 5 browser journeys → pass. `db:seed` was not run again: nothing it uses changed since its check on 2026-12-31 → AC-15
- [x] GitHub website field → `https://helpdeskpro-demo.vercel.app` → AC-14

Good to know: many requests in a short time from one address make Vercel answer with a "Security Check" page (403) for some minutes. Space out the checks made with `curl`.
