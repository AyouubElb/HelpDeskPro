# Verify: Quality checks in CI · spec 0002 · updated 2026-12-22
_Steps derived from spec 0002 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

## Local checks (verified 2026-12-22)
Code covered: `.gitattributes`, `server/package.json`, `client/package.json`, `server/eslint.config.js`, `client/eslint.config.js`, `server/.prettierrc.json`, `client/.prettierrc.json`, `server/.prettierignore`, `client/.prettierignore`, `client/playwright.config.ts`
- [x] `git add --renormalize .` after adding `.gitattributes` → no file changes, the index holds no CRLF file → AC-2
- [x] `npm run format:check` in `server/` and `client/` on the formatted repo → exit 0 → AC-1
- [x] `npm run format:check` before the reformat → exit 1, lists 4 server and 9 client files → AC-1
- [x] `server/package.json` has `"typescript": "~6.0.2"`; `npx tsc -v` → 6.0.3; typecheck, 56 tests and build pass → AC-3
- [x] `npm run lint` in `server/` → 0 errors, 0 warnings → AC-4, AC-6
- [x] `npm run lint` in `client/` → 0 errors, 0 warnings; `projectService` resolves the solution style `tsconfig.json` with no `parserOptions.project` → AC-5, AC-6
- [x] `grep -rn eslint-disable server/src client/src client/e2e` → no inline disable → AC-6
- [x] `npm run check` in `server/` (Postgres running) and `client/` → runs format:check, lint, typecheck, test, build in that order, exit 0 → AC-7
- [x] Lint and format installs succeed without `--force` or `--legacy-peer-deps`; ESLint 10, Prettier 3.10.3 exact in both packages → value sourcing (ESLint major, Prettier version)
- [x] Fresh clone with `core.autocrlf=true`, `npm ci`, `npm run format:check` in both packages → exit 0 → AC-2
- [x] Misformat one `.ts` file, `npm run check` → stops at `format:check`, same file CI reports → AC-1, AC-7

## CI on GitHub (verified 2026-12-22)
Code covered: `.github/workflows/ci.yml`, `.github/dependabot.yml`, `client/playwright.config.ts`
- [x] Push to `main` → `CI` green, jobs `server`, `client`, `e2e` (runs 51053236079, 51056910161, 51059609357, 51062959540) → AC-8
- [x] `server` job runs npm ci, db:generate, format:check, lint, typecheck, test, build against `postgres:18` with the job `DATABASE_URL`; tests create `helpdeskpro_test` → AC-8, value sourcing (`DATABASE_URL`, Postgres service)
- [x] `e2e` job starts the E2E API with the job `JWT_SECRET` (no `server/.env` in CI) and passes the journeys on `helpdeskpro_e2e` → AC-8, value sourcing (`JWT_SECRET`)
- [x] Draft PR #1, round A (misformatted server file, unused client variable, broken journey) → `server` red at `format:check`, `client` red at `lint`, `e2e` red at `test:e2e` (run 51066373163) → AC-9
- [x] Draft PR #1, round B (server type error, failing client test) → `server` red at `typecheck`, `client` red at `test`, `e2e` green (run 51067150790) → AC-9
- [x] Round A uploads one `playwright-report` artifact holding `playwright-report/` and `test-results/` with the trace, expiring after 7 days; round B (e2e green) uploads nothing → AC-10
- [x] A newer push to the PR branch cancels the older push run and the older pull_request run (runs 51067075019, 51067091303 cancelled) → AC-11
- [x] Timeouts 15, 10, 20 minutes; `setup-node` restores the npm cache in 1 to 5 s; Playwright browsers not cached → AC-11, value sourcing (npm cache key, Node version)
- [x] `permissions: contents: read` at the top, no job raises it; 7 `uses:` pinned to 40 character SHAs with `# vX.Y.Z`; `persist-credentials: false`; no secret, no `${{ }}` in a `run:` → AC-12, value sourcing (action SHAs)
- [x] `github-actions-hardening` review of both `.github/` files → nothing above INFO → AC-12
- [x] `github-actions-efficiency` audit against the real runs → no fix that keeps AC-8 intact → AC-11
- [x] Draft PR #1 closed and branch `ci-red-proof` deleted on GitHub and locally → AC-9
- [x] Dependabot opens its first `ci(deps): …` PR when an action has a newer release → AC-13 (accepted from the config and the green Dependabot run 51067786118; no PR yet, every action is on its latest release)
- [x] README badge renders on GitHub and links to the workflow runs; `## Scripts` lists format, format:check, lint, check → AC-14

## Automated tests already in the repo
- None for this feature: the checks are the CI jobs themselves. The lint fixes kept the existing suites green (server 56 tests, client 32 tests, 2 Playwright files).

## Still for /test to lock
- The throwaway breaks of PR #1 (deleted with the branch): each kind of break turns its job red → AC-9
- Dropped: `/test` skipped on 2026-12-22. AC-9 was proven once on PR #1, and the CI jobs run every check on each push, so a test of `ci.yml` would only repeat the config.

## Acceptance-criteria coverage
- AC-1 local steps 2, 3 · AC-2 local steps 1, 10 · AC-3 local step 4 · AC-4 local step 5 · AC-5 local step 6 · AC-6 local steps 5 to 7 · AC-7 local step 8 · AC-8 CI steps 1 to 3 · AC-9 CI steps 4, 5, 12 · AC-10 CI step 6 · AC-11 CI steps 7, 8, 11 · AC-12 CI steps 9, 10 · AC-13 CI step 13 · AC-14 CI step 14
