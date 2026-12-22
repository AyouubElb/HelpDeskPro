# 0002. Quality checks in CI: rationale

Decision record for [index.md](index.md). `/develop` does not need this file.

## Context

Nothing checks a change before it lands. Spec 0001 gave both packages a real test suite (`npm test`, `npm run test:e2e`), but it runs only when someone remembers to run it, on one Windows machine with a local Postgres. There is no linter, no formatter, and no CI. `client/AGENTS.md` still says "No lint is set up in this package yet". The repo is public and shown in interviews, so a red or missing check is visible to anyone who opens it.

Forces that shaped the choice:

- **Two independent npm packages, no root tooling** (root `AGENTS.md`). Every check has to run per package, and nothing may add a root `package.json`.
- **The server runs TypeScript 7.0.2**, the native compiler. Its npm package ships no JavaScript API (`lib/typescript.js` is absent, checked in `server/node_modules`). Any tool that reads types through that API cannot use it. The client runs TypeScript 6.0.
- **Tests need a real Postgres.** Server integration tests derive `helpdeskpro_test` from `DATABASE_URL`, and Playwright derives `helpdeskpro_e2e` (spec 0001). The E2E API (`serve-e2e.ts`) also needs `JWT_SECRET`, which locally comes from `server/.env`, which CI does not have.
- **`src/generated/` is gitignored**, so nothing compiles or type checks until `prisma generate` runs.
- **Windows with `core.autocrlf=true`.** A checkout can turn files into CRLF, while Prettier's default expects LF.
- **Solo developer pushing straight to `main`**, with little time to build and review. The checks must stay cheap to keep green, and a failure must say clearly which package and which step broke.

Without this, a broken type, rule or journey is found by hand, late, or by an interviewer.

## Options considered

The CI platform is not a choice: the repo lives on GitHub, so GitHub Actions. Postgres 18 matches the local install (18.4). The real decision was the linter, because of TypeScript 7.

### Option 1: ESLint with typescript-eslint in both packages, server moved to TypeScript 6.0

ESLint flat config, `typescript-eslint` `recommendedTypeChecked`, `eslint-plugin-react-hooks` in the client, `eslint-config-prettier` last. typescript-eslint 8.76 accepts `typescript >=4.8.4 <6.1.0` as a peer, so the server drops from 7.0 to 6.0 (basis: typescript-eslint peer range on npm).

**Pros**: the most widely known linter (easy to explain, most docs and answers use it); the official React hooks plugin, including the React Compiler rules; type aware rules are mature; one TypeScript version across the repo.
**Cons**: gives up TypeScript 7's speed on the server until typescript-eslint supports it; the TypeScript range must stay below 6.1 until then; ESLint plus its plugins is more config than a single binary.

### Option 2: Oxlint in both packages

One Rust binary with an `.oxlintrc.json`; type aware mode through `oxlint-tsgolint`, which runs on the same native compiler as TypeScript 7.

**Pros**: no clash with TypeScript 7; very fast; one tool, little config.
**Cons**: fewer plugins and no React Compiler rules; less familiar; React hooks rule coverage and the max warnings flag were not confirmed in the landscape check.

### Option 3: Biome lint, formatter off

Biome 2.6 as the linter only, since Prettier formats.

**Pros**: one fast binary, no TypeScript dependency, hooks rules.
**Cons**: half the tool switched off; its rule names differ from the ESLint names most docs use; type aware coverage unconfirmed.

### Option 4: ESLint in the client, Oxlint in the server

Each package gets the tool that fits its TypeScript.

**Pros**: keeps TypeScript 7 on the server and the official hooks plugin in the client.
**Cons**: two linters, two configs, two sets of rule names in one small repo.

## Rationale

Option 1. The engineer picked ESLint for its familiarity, and the cost it brings is small here. TypeScript 6.0 accepts every option the server's `tsconfig.json` uses (6.0 is the bridge release whose deprecations 7.0 removes), so moving back needs no code change. On about 50 server files, 7.0's speed gain is seconds. The alternative way to keep 7.0, installing TypeScript 6 as `typescript` and 7 under an alias with scripts calling its `tsc` by path, leaves two compilers that can disagree, held together by an undocumented trick (basis: typescript-eslint issues #10940 and #13294, workarounds only in blog posts). One compiler version across both packages is simpler to operate and to explain.

Type aware rules earn their extra dependency: `no-floating-promises` and `no-misused-promises` catch forgotten `await`s in the services and in the TanStack mutation code, which `tsc` cannot see. `recommendedTypeChecked` rather than `strictTypeChecked` keeps the noise low enough that zero warnings stays realistic.

Three parallel jobs (server, client, e2e) beat one job: the check list names the broken package directly, and the slowest part (E2E with a browser) no longer delays the others. Pinning actions to commit SHAs with Dependabot keeping them fresh is the hardened default for a public repo, and costs one small PR a week (basis: github-actions-hardening skill, supply chain step).

Prettier with `singleQuote: true, printWidth: 120` matches the existing code (329 single quote imports, no double quote ones, 27 lines over 120 characters), so the one time reformat stays small. A `.gitattributes` forcing LF keeps Prettier's default line ending true on Windows and in CI (basis: Prettier `endOfLine` default).

## References

**Project sources**:
- Root `AGENTS.md`: two independent packages, no root tooling, conventional commits
- Spec [0001](../0001-test-foundation/index.md): test databases derived from `DATABASE_URL`, the scripts CI runs, its Follow-up naming this feature
- `server/node_modules/typescript` 7.0.2: no `lib/typescript.js`
- `.claude/skills/github-actions-hardening/`: severity guide, SHA pinning, `permissions:`, `persist-credentials`

**Practices & standards**:
- Least privilege `GITHUB_TOKEN` (`contents: read`)
- Pin third party code to immutable references (commit SHAs) and update them by bot
- Run in CI exactly the scripts developers run locally
- Do not cache Playwright browsers in CI

**Links** (web verified on 2026-12-21):
- typescript-eslint on npm (version 8.76.0, peer `typescript <6.1.0`): https://registry.npmjs.org/typescript-eslint/latest
- typescript-eslint TypeScript 7 tracking issue: https://github.com/typescript-eslint/typescript-eslint/issues/10940
- typescript-eslint `@typescript/native` peer issue: https://github.com/typescript-eslint/typescript-eslint/issues/13294
- eslint-plugin-react-hooks on npm (7.1.1): https://registry.npmjs.org/eslint-plugin-react-hooks/latest
- Prettier on npm (3.10.3): https://registry.npmjs.org/prettier/latest
- Oxlint on npm (1.98.0): https://registry.npmjs.org/oxlint/latest
- Biome on npm (2.6.11): https://registry.npmjs.org/@biomejs/biome/latest
- setup-node advanced usage (multiple lockfiles in `cache-dependency-path`): https://raw.githubusercontent.com/actions/setup-node/main/docs/advanced-usage.md
- Playwright CI guide (`install --with-deps`, browser caching not recommended): https://playwright.dev/docs/ci
- Postgres official image tags (`18`): https://hub.docker.com/_/postgres/tags

## Landscape check (2026-12-21)

Summary of the one web check run during the design conversation. Full notes in `docs/.agent-cache/research/ci-quality-checks.md` (local cache).

| Tool | Version | Relevant finding |
|---|---|---|
| typescript-eslint | 8.76.0 | Peer `typescript >=4.8.4 <6.1.0`, `eslint ^8.57 \|\| ^9 \|\| ^10`; TypeScript 7 support experimental (`EXPERIMENTAL_backend: 'tsgo'`), tracked in #10940 |
| eslint-plugin-react-hooks | 7.1.1 | Flat preset `configs.flat.recommended`; React Compiler rules included |
| Prettier | 3.10.3 | `eslint-config-prettier/flat`, last in the array, turns off conflicting rules (not verified on npm) |
| Oxlint | 1.98.0 | Type aware mode reported stable on tsgolint v7; hooks rules and max warnings not verified |
| Biome | 2.6.11 | Type aware and hooks coverage not verified |
| actions/setup-node | v7 | `cache-dependency-path` accepts a list of lockfiles |
| actions/checkout, actions/upload-artifact | not verified | Resolve the latest release at build time |
| postgres image | `18` | Official tag; the PGDATA change in 18 does not affect a service container without a volume |
