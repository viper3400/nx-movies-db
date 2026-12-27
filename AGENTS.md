# Agent Guide

This file is the first stop for AI agents working in this repository. Prefer these notes over inferred conventions when they conflict with generated or stale docs.

## Repository Shape

`nx-movies-db` is an Nx TypeScript monorepo for a private movie collection app.

- `apps/movies-ui`: Next.js UI. It uses NextAuth, server actions, Apollo, HeroUI, and components from `shared-ui`.
- `apps/movies-service`: Express/Yoga GraphQL service.
- `libs/movies-graphql-lib`: GraphQL schema, Pothos objects/types, Yoga setup, and API behavior.
- `libs/movies-prisma-lib`: Prisma schema, generated client, and database access functions.
- `libs/shared-ui`: reusable React UI components and Storybook stories.
- `libs/shared-types`: cross-project TypeScript types.
- `libs/stocks-lib` and `libs/stocks-backend`: stock/importer code; do not mix this with movie app changes unless the task asks for it.

Primary request flow:

```text
movies-ui -> /api/graphql-proxy -> movies-service -> movies-graphql-lib -> movies-prisma-lib -> MySQL
```

## Hard Boundaries

- Do not hand-edit generated Prisma/Pothos output:
  - `libs/movies-prisma-lib/src/generated/**`
  - `libs/movies-graphql-lib/src/lib/graphql/pothos-prisma-types.ts`
- Regenerate Prisma/Pothos files with `npm run prisma:generate` after changing `libs/movies-prisma-lib/prisma/prisma.schema`.
- All movie database access should go through `movies-prisma-lib` and the GraphQL API boundary. UI code should not talk directly to Prisma or MySQL.
- Runtime configuration is rooted at `.env` / `.env.local`; `.env.example` is the committed template.
- Keep secrets out of commits.
- Do not broad-refactor naming drift between `video` and `movie` unless the task explicitly asks for that migration. The legacy MySQL schema still uses many `videodb_*` names.

## Nx Tags And Boundaries

Projects are tagged by `scope:*`, `type:*`, and sometimes `platform:*`. ESLint enforces these tags through `@nx/enforce-module-boundaries`.

- `scope:movies` may depend on `scope:movies` and `scope:shared`.
- `scope:stocks` may depend on `scope:stocks` and `scope:shared`.
- `scope:shared` may only depend on `scope:shared`.
- `type:app` is the outer layer and may depend on API, data-access, server, UI, shared, and type libraries.
- `type:api` may depend on data-access, shared, and type libraries.
- `type:data-access` should stay below API/UI and may depend only on shared and type libraries.
- `type:ui` may depend on UI, shared, and type libraries.
- `type:types` should remain dependency-light and may only depend on type libraries.

## Common Commands

Use root scripts where possible:

```bash
npm run lint
npm run build
npm run test
npm run test:ui
npm run test:db
npm run test:e2e
npm run storybook
npm run test:storybook
npm run prisma:generate
npm run prisma:format
npm run db:start
npm run db:ps
npm run db:stop
npm run dev:all
npm run build:all
npm run dev:service
npm run dev:ui
```

Notes:

- `npm run test` intentionally excludes DB-backed Prisma tests and service e2e tests.
- `npm run test:db` requires the local MySQL test database. See `docs/workflows/e2e.md` for the DB startup flow.
- `npm run test:e2e` expects the database, GraphQL service, and UI to already be running.
- For focused work, prefer direct Nx commands such as `npx nx run shared-ui:test` or `npx nx run movies-graphql-lib:test`.

## E2E Test Perspective

- Treat e2e coverage from a tester's perspective, not a developer's convenience perspective. Prefer assertions that validate the user-visible contract and persisted behavior, not just that the page rendered, a save completed, or a field is non-empty.
- For behavior with semantic meaning, assert the business rule. Example: for "last update" behavior, do not stop at "the field has a value"; verify that a real edit causes the persisted value to advance and that the user sees the changed value after save or reload.
- Be wary of weak assertions that can pass while the feature is still broken. "Value exists", "toast appeared", or "request returned 200" are smoke signals, not proof that the requirement holds.
- When exact timestamps, IDs, or formatting are unstable, avoid brittle exact-string checks, but still assert a meaningful contract such as "value changed", "value is not earlier than before", or "reloaded state matches the saved state".
- If an e2e assertion is difficult to express because the UI control is awkward, do not lower the bar by weakening the assertion. Instead, combine user-level checks with a persisted-state check through the existing API boundary when needed.

### Serenity/JS And Combinatorial Coverage

- Express Serenity/JS scenarios in the collection domain, for example "searches the collection" and "chooses a suggested movie". Keep locators, test IDs, and browser-level mechanics in a screen abstraction or reusable interaction.
- Use pairwise coverage for independent behavioural dimensions. Document the dimensions and constraints in the test; do not use an opaque exhaustive matrix when a smaller pairwise set covers the important interactions.
- Seed records through the GraphQL API boundary and give fixtures believable, purpose-revealing domain titles. Technical test-design terms such as "pairwise" must not appear in user-visible fixture data.
- When fixture uniqueness is needed, put the generated value in a readable suffix, for example `Movie title (seed 123456789)`.

## UI Conventions

- Shared/reusable components belong in `libs/shared-ui`; app-specific wiring belongs in `apps/movies-ui`.
- Storybook stories live next to shared UI components and are useful verification targets for visual changes.
- HeroUI `Input` and `Textarea` must use `onValueChange` instead of `onChange`; the ESLint config warns about this because of a composition issue.
- Keep app routes under `apps/movies-ui/src/app`.
- Use existing icons/components before adding new visual primitives.
- In Storybook play functions and UI tests, use stable `data-testid` anchors as the base query for component-specific fields and controls. When asserting accessible role/name, first query the nearest `data-testid` container, then scope semantic queries with `within(...)`, for example:
  ```ts
  const field = canvas.getByTestId('video-field-istv');
  const checkbox = within(field).getByRole('checkbox', { name: 'TV series' });
  ```
- When changing files that are excluded from a project's default typecheck target, run the TypeScript config that includes the touched files before claiming type safety. For `libs/shared-ui/src/components/*.stories.tsx`, run `npx tsc --noEmit -p libs/shared-ui/tsconfig.storybook.json`; if unrelated existing errors remain, state that clearly and confirm whether the touched file is clean.

## Backend And Data Conventions

- GraphQL schema work lives in `libs/movies-graphql-lib/src/lib/graphql`.
- Prisma access functions live in `libs/movies-prisma-lib/src/lib`.
- The Prisma schema is `libs/movies-prisma-lib/prisma/prisma.schema`.
- The development database is bootstrapped by `npm run db:start`: Prisma
  migrations run first, then `seed/videodb-data.sql` is loaded as fixtures.
- Database migrations have a dedicated CI job, gated by the `db` path filter.
  Keep `tools/test-db-migrations.sh` and that filter in sync with migration,
  bootstrap, and fixture changes. The migration suite tests a clean install and,
  as migration history grows, upgrades from every previous migration prefix with
  representative data; direct-to-head runs cover skipped-version upgrades.
- DB-backed tests usually need:
  - `DATABASE_URL`
  - `DATABASE_HOST`
  - `DATABASE_PORT`
  - `DATABASE_USER`
  - `DATABASE_PASSWORD`
  - `DATABASE_NAME`

## Documentation

- `README.md`: top-level setup and configuration summary.
- `CONFIG_README.md`: environment variable matrix.
- `docs/agent-prompt-template.md`: suggested prompt template for working with agents on this repo.
- `docs/workflows/ui-change.md`: focused workflow for UI, shared component, and Storybook changes.
- `docs/workflows/graphql-change.md`: focused workflow for API contract and GraphQL service changes.
- `docs/workflows/prisma-change.md`: focused workflow for Prisma schema and DB-backed changes.
- `docs/workflows/e2e.md`: focused workflow for local DB/service/UI/e2e runs.
- `docs/image-handling.md`: cover/poster image behavior.

## Working Style

- Use `rg` / `rg --files` for search.
- Prefer existing Nx targets and local patterns over new tooling.
- Keep changes scoped to the project involved in the task.
- If generated files change, mention the command that produced them.
- If a command requires a running DB, say so instead of treating the failure as a code failure.
- Agent sessions may run in non-interactive shells. Ensure `node` and `npm` are available on `PATH` in that context too; if using `mise`, enable shell activation so automated sessions can resolve the pinned Node version from `.mise.toml`.

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
