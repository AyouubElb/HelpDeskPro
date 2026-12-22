# 0002. Quality checks in CI: lint, format, types, tests and E2E on every push

**Date**: 2026-12-21
**Status**: In Progress

## Summary

Every push and every pull request now runs the same checks you can run locally: formatting (Prettier), lint (ESLint with type aware rules), typecheck, the Vitest suites, the builds, and the three Playwright journeys. They run on GitHub Actions in three parallel jobs (server, client, e2e), so a red check names the package that broke. ESLint cannot read TypeScript 7 yet, so the server moves back to TypeScript 6.0, the same version as the client. The workflow is locked down for a public repo: read only token, actions pinned to commit hashes, Dependabot keeping them fresh.

## Rationale

Reasoning and options: see [rationale.md](rationale.md).

## Requirements

**User stories**:
- As the developer, I want every push checked automatically, so that a broken test, type, rule or journey is caught before it sits on `main`.
- As the developer, I want one local command that runs what CI runs, so that I can push with confidence.
- As someone reviewing the repo, I want to see green, locked down checks, so that I can trust the code is held to a standard.

**Acceptance criteria**:
- **AC-1**: Formatting. Each package has `.prettierrc.json` set to `{ "singleQuote": true, "printWidth": 120 }` and a `.prettierignore`. Prettier is pinned to the same exact version in both packages. `npm run format` rewrites files, and `npm run format:check` exits 0 on the repo and non zero when a `.ts` file is misformatted. Markdown, lockfiles, `dist/`, `src/generated/`, `test-results/` and `playwright-report/` are never formatted.
- **AC-2**: Line endings. A root `.gitattributes` holds `* text=auto eol=lf`, and the index is renormalized once. `npm run format:check` passes on a Windows checkout with `core.autocrlf=true`.
- **AC-3**: Server TypeScript. `server/package.json` pins `typescript` to `~6.0.2`, the same range as the client. `npm run typecheck`, `npm test` and `npm run build` in `server/` exit 0, with no source change caused by the move.
- **AC-4**: Server lint. `npm run lint` runs `eslint . --max-warnings 0` with `eslint.config.js` built from `@eslint/js` recommended, typescript-eslint `recommendedTypeChecked` (type information through `projectService`), Node globals, and `eslint-config-prettier` last. It lints `src/` (tests included), `prisma/` and the config files, ignores `dist/` and `src/generated/`, and exits 0.
- **AC-5**: Client lint. `npm run lint` runs `eslint . --max-warnings 0` with the same base as AC-4 plus `eslint-plugin-react-hooks` flat `recommended`, browser globals for `src/`, and Node globals for `e2e/` and the config files. It ignores `dist/`, `test-results/` and `playwright-report/`. The only change to a preset rule is `@typescript-eslint/no-misused-promises` with `checksVoidReturn: { attributes: false }`. It exits 0.
- **AC-6**: The existing code passes. Both packages lint with zero errors and zero warnings after the fixes. No preset rule is turned off in config beyond AC-5. Each inline `eslint-disable` comment names one rule and states a reason after `--`. An unused disable comment is an error (`reportUnusedDisableDirectives: 'error'`).
- **AC-7**: Local check. `npm run check` in each package runs `format:check`, `lint`, `typecheck`, `test` and `build` in that order, and stops at the first failure. In `server/` it needs the local Postgres, like `npm test`. E2E stays a separate command (`npm run test:e2e`).
- **AC-8**: Workflow. `.github/workflows/ci.yml` (named `CI`) runs on every `push` to any branch and on every `pull_request`. It has three parallel jobs on Node 24, named `server`, `client` and `e2e`. `server` and `e2e` each get a `postgres:18` service. Steps:
  - `server`: `npm ci`, `npm run db:generate`, `format:check`, `lint`, `typecheck`, `test`, `build`.
  - `client`: `npm ci`, `format:check`, `lint`, `typecheck`, `test`, `build`.
  - `e2e`: `npm ci` in both packages, `npm run db:generate` in `server/`, `npx playwright install --with-deps chromium` in `client/`, then `npm run test:e2e`.
- **AC-9**: Red on break. On a pull request, each of these, alone, makes the named job fail at the matching step:
  - a failing Vitest test (`server` or `client`)
  - a type error
  - a lint error or warning
  - a misformatted file
  - a failing Playwright journey (`e2e`)

  This is shown once on a throwaway pull request, closed and deleted afterwards.
- **AC-10**: E2E evidence. Playwright runs with `retries: 0` and with `forbidOnly` in CI, and writes an HTML report only in CI. When the `e2e` job fails, it uploads `client/playwright-report/` and `client/test-results/` as one artifact named `playwright-report`, kept 7 days. Nothing is uploaded on success.
- **AC-11**: Run hygiene.
  - A newer push to the same branch and event cancels the older run still in progress.
  - Job timeouts: `server` 15 minutes, `client` 10, `e2e` 20.
  - npm downloads are cached by `actions/setup-node`, keyed on the lockfiles. Playwright browsers are not cached.
- **AC-12**: Security.
  - The workflow sets `permissions: contents: read` at the top, and no job raises it.
  - Every `uses:` is pinned to a full 40 character commit SHA, with a `# vX.Y.Z` comment.
  - `actions/checkout` runs with `persist-credentials: false`.
  - The only triggers are `push` and `pull_request`. No repository secret is used, and no `${{ github.event.* }}` value is placed inside a `run:` script.
  - The `github-actions-hardening` review of both `.github/` files reports no finding above INFO.
- **AC-13**: Dependabot. `.github/dependabot.yml` checks the `github-actions` ecosystem weekly, and its commit messages read `ci(deps): …`.
- **AC-14**: Docs. The README (French) shows the CI status badge near the title. Its `## Scripts` section lists `format`, `format:check`, `lint` and `check` for both packages.

## Decision

**Chosen option**: Option 1: ESLint with typescript-eslint in both packages, the server moved to TypeScript 6.0, Prettier, and one GitHub Actions workflow with three parallel jobs.

**Implementation skills**: `github-actions-hardening` (`github/awesome-copilot`, `.claude/skills/github-actions-hardening/`, the AC-12 review) · `github-actions-efficiency` (`github/awesome-copilot`, `.agents/skills/github-actions-efficiency/`, the AC-11 audit once real runs exist; where it suggests narrowing triggers or merging jobs, this spec's AC-8 wins) · `playwright-cli` (`@playwright/cli`, `.claude/skills/playwright-cli/`, the CI changes to `playwright.config.ts`) · `prisma-cli` (`prisma/skills`, `.claude/skills/prisma-cli/`, `prisma generate` in CI; never `migrate reset` or `db push`)

## Feature design

**Data model sketch**: none. No schema change and no migration.

**Interface surface** (scripts and jobs, the equivalent of an API for this feature):

| Package | Script | Runs |
|---|---|---|
| both | `format` | `prettier . --write` |
| both | `format:check` | `prettier . --check` |
| both | `lint` | `eslint . --max-warnings 0` |
| both | `lint:fix` | `eslint . --fix` |
| both | `check` | `npm run format:check && npm run lint && npm run typecheck && npm test && npm run build` |

| Job | Working dir | Service | Timeout | Fails when |
|---|---|---|---|---|
| `server` | `server/` | `postgres:18` | 15 min | format, lint, type, unit or integration test, build |
| `client` | `client/` | none | 10 min | format, lint, type, page test, build |
| `e2e` | `client/` (and `server/` for install and generate) | `postgres:18` | 20 min | a Playwright journey |

New files:
- `.github/workflows/ci.yml`
- `.github/dependabot.yml`
- `.gitattributes`
- in each package: `eslint.config.js`, `.prettierrc.json`, `.prettierignore`

Changed files:
- both `package.json` (scripts and dev dependencies; `typescript` `~6.0.2` in `server/`)
- `client/playwright.config.ts` (CI reporter, `forbidOnly`, explicit `retries: 0`)
- `README.md`

**Value sourcing**:

| Action | Value | Source |
|---|---|---|
| `server` job | `DATABASE_URL` | job `env`: `postgresql://postgres:postgres@localhost:5432/helpdeskpro`. The tests derive `helpdeskpro_test` from it (spec 0001), and `prisma migrate deploy` creates it |
| `server` job | `NODE_ENV`, `JWT_SECRET`, `CLIENT_URL` for tests | already fixed in `server/vitest.config.ts`, nothing to add |
| `e2e` job | `DATABASE_URL` | same job `env` value; `serve-e2e.ts` derives `helpdeskpro_e2e` |
| `e2e` job | `JWT_SECRET` for the E2E API | job `env` literal `ci-e2e-only-jwt-secret-not-a-real-secret` (40 characters, used nowhere else). Without it `env.ts` exits, since CI has no `server/.env` |
| `e2e` job | `PORT`, `CLIENT_URL`, `VITE_API_URL` | already set by `serve-e2e.ts` and `playwright.config.ts` |
| Postgres service | user and password | `POSTGRES_PASSWORD: postgres` in the service `env` (default user `postgres`), test only. Port `5432:5432`, health check `pg_isready` |
| All jobs | Node version | `node-version: 24` in `actions/setup-node` |
| All jobs | npm cache key | `cache: npm` with `cache-dependency-path` set to the job's lockfile (both lockfiles in `e2e`) |
| Workflow | each action's SHA and version comment | resolved at build from the action's latest release tag (`gh api repos/<owner>/<repo>/releases/latest`, then the tag's commit). `actions/setup-node` is v7; resolve `actions/checkout` and `actions/upload-artifact` the same way |
| Playwright config | "running in CI" | `process.env.CI`, which GitHub Actions sets to `true` |
| `e2e` job | Chromium build | the version matching the locked `@playwright/test`, through `npx playwright install --with-deps chromium` |
| Lint setup | ESLint major | the newest major that `typescript-eslint`, `eslint-plugin-react-hooks` and `eslint-config-prettier` all accept as a peer. `npm install` must succeed without `--force` or `--legacy-peer-deps` |
| Format setup | Prettier version | the latest 3.x at build time, installed with `--save-exact`, the same in both packages |
| README | badge | `https://github.com/AyouubElb/HelpDeskPro/actions/workflows/ci.yml/badge.svg`, linking to the workflow's runs page |
| Dependabot | commit prefix | `commit-message: { prefix: "ci", include: "scope" }` |

**Key invariants**:
- CI runs the package scripts, never its own copy of a command. A check changes in `package.json`, and CI and `npm run check` follow.
- `typescript` stays below 6.1 in both packages until typescript-eslint supports TypeScript 7 (its peer range is `<6.1.0`).
- Lint needs the generated Prisma client (type aware rules), so `db:generate` always runs before `lint` and `typecheck` in the `server` job.
- Job names `server`, `client` and `e2e` are stable. They become the required checks if branch protection is turned on later.
- Every action is pinned by SHA. A tag reference is a review finding, never a shortcut.

**Security model**:
- The `GITHUB_TOKEN` can only read repository contents. No job writes, comments or deploys.
- `pull_request` (never `pull_request_target`) runs fork code with no secrets and a read only token. The repo defines no secrets, and the test values in the workflow are public by design.
- Checkout does not leave the token on disk. Untrusted event fields (branch names, PR titles) never reach a shell.
- Supply chain: SHA pins plus weekly Dependabot PRs for actions. npm packages are installed with `npm ci` from the committed lockfiles.

**Configuration required**: no new application environment variable and no GitHub secret. The CI only values are in the table above.

**Critical test scenarios**:
- Happy path: a push to `main` shows `CI` green with three jobs, verifies **AC-8**, **AC-11**
- Failure case: a throwaway PR with one deliberate break per kind turns the right job red at the right step, verifies **AC-9**; a broken journey uploads the trace, verifies **AC-10**
- Permission: the workflow's token is read only and every action is SHA pinned, and the hardening review finds nothing above INFO, verifies **AC-12**
- Local parity: `npm run check` fails on the same misformatted file as CI, verifies **AC-1**, **AC-7**
- Windows: a fresh clone with `core.autocrlf=true` passes `format:check`, verifies **AC-2**

## Build plan

Tracer Bullet: slice 1 runs the existing checks end to end on GitHub, already locked down. Each later slice adds one check locally, wires it into the same jobs, and lands green.

**Slice 1: the pipeline, end to end**
1. Add `.gitattributes` (`* text=auto eol=lf`) and run `git add --renormalize .` in its own commit, satisfies **AC-2**.
2. Write `.github/workflows/ci.yml` with the three jobs running the checks that already exist: `typecheck`, `test`, `build`, and E2E with the Postgres services, the job `env` values, top level `permissions`, SHA pinned actions, `persist-credentials: false`, concurrency, timeouts and the npm cache. Satisfies **AC-8**, **AC-11**, **AC-12**.
3. In `playwright.config.ts`, add the CI HTML reporter, `forbidOnly: !!process.env.CI` and `retries: 0`; add the failure only artifact upload to the `e2e` job. Push, and see all three jobs green. Satisfies **AC-10**.

**Slice 2: formatting**
4. In both packages, install Prettier (exact, same version), add `.prettierrc.json`, `.prettierignore` and the `format` and `format:check` scripts. Run `npm run format` as its own commit (`style: format with Prettier`). Satisfies **AC-1**.
5. Add the `format:check` step to the `server` and `client` jobs. Satisfies **AC-8**.

**Slice 3: server lint**
6. Move the server to `typescript` `~6.0.2`, then run `typecheck`, `test` and `build`. Satisfies **AC-3**.
7. Install ESLint, `@eslint/js`, `typescript-eslint`, `eslint-config-prettier` and `globals`; write `eslint.config.js` and the `lint` and `lint:fix` scripts. Satisfies **AC-4**.
8. Fix every finding in the server code (its own commit), then add the `lint` step after `db:generate` in the `server` job. Satisfies **AC-6**, **AC-8**.

**Slice 4: client lint and the local check**
9. Same as tasks 7 and 8 for the client, plus `eslint-plugin-react-hooks` and the `no-misused-promises` setting. Satisfies **AC-5**, **AC-6**, **AC-8**.
10. Add `npm run check` to both packages. Satisfies **AC-7**.

**Slice 5: upkeep, proof and docs**
11. Add `.github/dependabot.yml`. Satisfies **AC-13**.
12. Run the `github-actions-hardening` review on `.github/`, and fix anything above INFO. Then run the `github-actions-efficiency` audit against the real runs, and apply only the fixes that keep AC-8 intact. Satisfies **AC-11**, **AC-12**.
13. Push a throwaway branch with one deliberate break per kind, open a draft PR, check that each job fails at the right step and that the artifact appears, then close the PR and delete the branch. Satisfies **AC-9**, **AC-10**.
14. Update the README: the badge, and the new scripts in `## Scripts`. Satisfies **AC-14**.

## Consequences

**Positive**:
- A broken test, type, rule, format or journey shows as a red check within minutes, named by package and step.
- `npm run check` gives the same answer as CI before you push.
- The workflow follows the hardening practices a reviewer looks for: least privilege token, SHA pins, no secrets.
- Type aware lint catches forgotten `await`s that `tsc` lets through.

**Negative / tradeoffs**:
- The server gives up TypeScript 7's speed until typescript-eslint supports it, and both packages must stay below 6.1 until then.
- "Every push and every PR" runs twice for a branch with an open PR (push and pull_request events). It costs free public repo minutes, nothing else.
- Lint fixes and the Prettier pass touch many files once, which makes `git blame` noisier. They land in their own commits.
- No branch protection: a red check warns but does not block a direct push to `main`.
- The CI only test values (`postgres` password, the E2E `JWT_SECRET`) sit in a public file. They are harmless because they protect nothing outside the CI runner, but they must never be reused anywhere real.
- Weekly Dependabot PRs need a quick review and merge.
- `postgres:18` is referenced by tag, not digest, so a new 18.x image can change under CI. Low risk, and it matches how the local install moves too.

**Neutral**:
- `projectService` should resolve the client's solution style `tsconfig.json` (references to `tsconfig.app.json` and `tsconfig.node.json`). If it does not, set `parserOptions.project` to those two files. The build confirms which.
- `eslint.config.js` and other `.js` files get `tseslint.configs.disableTypeChecked`, since they sit outside the TypeScript projects.
- Some `recommendedTypeChecked` rules (for example `unbound-method` around `vi.spyOn`) may fire in tests. They get fixed like any finding, or get a reasoned inline disable (AC-6).
- Lint and format conventions are new patterns to follow in every later feature.

## Follow-up

- [ ] `/sync`: root `AGENTS.md` `## Stack` and `## Commands` gain ESLint, Prettier, GitHub Actions, `npm run check` and `npm run format`; note the server now runs TypeScript 6.0 and why.
- [ ] `/sync`: root `AGENTS.md` `## Agent skills` gains `github-actions-efficiency` (`github/awesome-copilot`, `.agents/skills/github-actions-efficiency/`); its `Declined:` line records `patricio0312rev/skills@eslint-prettier-config` and `wshobson/agents@github-actions-templates` (both contradict this spec) and the GitHub MCP server (the `gh` CLI covers it).
- [ ] `/sync`: remove "No lint is set up in this package yet" from `client/AGENTS.md`, and add a gotcha in both package files: keep `typescript` below 6.1 until typescript-eslint supports 7.
- [ ] When typescript-eslint supports TypeScript 7 as a stable peer (issue #10940), move both packages to 7 in one change.
- [ ] If you start working through pull requests, turn on branch protection for `main` with `server`, `client` and `e2e` as required checks.
- [ ] Spec 0001's Follow-up item "Feature 2 (CI)" is covered by this spec.
- [ ] `docs/.agent-cache/` (the local research and tool discovery cache from this design) is not gitignored yet; add it to `.gitignore`, or delete it.
