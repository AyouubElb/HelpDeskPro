# Verify: live demo · spec 0010 · updated 2026-12-31
_Steps derived from spec 0010 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

A ticked box was run and seen passing by the date of its section. Address: https://helpdeskpro-demo.vercel.app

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
- [ ] Admin button, and the normal form with an email and a password → log in → AC-2
- [x] `x-vercel-id` of the API answers → `fra1` → AC-4
- [x] Build log → "No pending migrations to apply" → AC-5
- [x] Login line in the Vercel log → the visitor's real address → AC-9
- [ ] Login on the live site with a fake `X-Forwarded-For` → the log still shows the real address → AC-9
- [x] `/api/docs/` → its style and both scripts arrive with the right types; `/api/docs.json` answers → AC-11
- [x] Pages and API answers → `X-Robots-Tag: noindex` → AC-12
- [x] GitHub checks `server`, `client` and `e2e` on the deployed version → green → AC-15
- [x] The Neon host and password in the tracked files → not found → AC-8 (`JWT_SECRET` still to search)

Good to know: many requests in a short time from one address make Vercel answer with a "Security Check" page (403) for some minutes. Space out the checks made with `curl`.
