# Prisma Change Workflow

Use this when changing the Prisma schema, generated Prisma client, database access functions, or DB-backed behavior.

## Where To Work

- Prisma schema: `libs/movies-prisma-lib/prisma/prisma.schema`.
- Database access functions: `libs/movies-prisma-lib/src/lib`.
- Prisma client setup: `libs/movies-prisma-lib/src/prismaclient.ts`.
- Prisma test setup: `libs/movies-prisma-lib/jest.setup.ts`.
- Data-only test fixtures: `seed/videodb-data.sql`. The full legacy dump is
  retained at `seed/videodb.sql`; bootstrap no longer imports its schema.

## Generated Files

Do not hand-edit:

- `libs/movies-prisma-lib/src/generated/**`
- `libs/movies-graphql-lib/src/lib/graphql/pothos-prisma-types.ts`

If your editor or search lands in `libs/movies-prisma-lib/src/generated`, treat it as read-only reference material. Make changes in the Prisma schema or in wrapper functions under `libs/movies-prisma-lib/src/lib`.

After schema changes, run:

```bash
npm run prisma:generate
```

Use Prisma formatting when changing the schema:

```bash
npm run prisma:format
```

## Schema Naming

The legacy MySQL schema uses many `videodb_*` and `video` names. Do not rename broad areas from `video` to `movie` unless the task is explicitly a naming migration. Prefer narrow changes that preserve the current DB mapping.

## DB-Backed Tests

`npm run test:db` requires a running local MySQL test database and these environment variables:

- `DATABASE_URL`
- `DATABASE_HOST`
- `DATABASE_PORT`
- `DATABASE_USER`
- `DATABASE_PASSWORD`
- `DATABASE_NAME`

See `docs/workflows/e2e.md` for the Docker Compose startup flow used by local e2e tests.

The CI `Database migration paths` job is gated by DB-related file changes. It
checks fresh installation and, once multiple migrations exist, starts from each
historical migration prefix, adds representative data, deploys all remaining
migrations, and verifies migration completion and data preservation. This also
covers direct upgrades that skip intermediate application releases because
Prisma deploys the complete pending migration chain. With only one migration,
CI can verify fresh creation but there is not yet a prior schema version to
upgrade from. Preserve this coverage when changing migrations, DB bootstrap, or
the CI `db` path filter.

## Useful Commands

```bash
npm run prisma:format
npm run prisma:generate
npm run lint
npm run test:db
npx nx run movies-prisma-lib:test
```
