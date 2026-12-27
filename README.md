# NX-MOVIES-DB

[Original NX Readme](NX_README.md)

## User documentation

The published user guide is available at
[viper3400.github.io/nx-movies-db](https://viper3400.github.io/nx-movies-db/).
It includes versioned configuration instructions for local and staging
deployments. Documentation source lives in [`user-docs/`](user-docs/).

## App Settings

All services now read from the workspace root `.env` (create it with `cp .env.example .env` and keep secrets out of git). For a complete matrix of variables, see [`CONFIG_README.md`](CONFIG_README.md).

### movies-service

| Setting | Description |
| --- | --- |
| `DATABASE_URL` | Prisma ORM connection string (also split into the discrete `DATABASE_*` values). |
| `JWT_SECRET` | Shared symmetric key for Yoga + UI proxy tokens. |
| `HOST` / `PORT` | Movies-service bind address (defaults `0.0.0.0:7100`). |

### movies-ui

| Setting | Description |
| --- | --- |
| `GRAPHQL_URL` | Internal Yoga endpoint the proxy forwards to. |
| `GRAPHQL_PROXY_URL` | Optional override for the `/api/graphql-proxy` route the Apollo client uses. |
| `GITHUB_ID` / `GITHUB_SECRET` | GitHub OAuth credentials. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth credentials. |
| `NEXTAUTH_SECRET` / `NEXTAUTH_URL` | Required by NextAuth for JWT/session signing and callback URL resolution. |
| `JWT_SECRET` | Must match the backend value so the UI can mint API tokens. |
| `videodb_users.email` | Curated database email used to authorize a signed-in OAuth user. The same row supplies the owner ID and legacy user name. |
| `NEXT_PUBLIC_TEST_MODE`, `NEXT_PUBLIC_TEST_USERS` | Enable stub sessions for local runs. |
| `APP_BASE_PATH` | Next.js `basePath` value (e.g., `/movies`). |
| `COVER_IMAGE_PATH` | Filesystem folder containing cover images served by `/api/cover-image/[id]`. |
| `POSTER_IMAGE_PATH` | Filesystem folder containing poster/background images served by `/api/poster-image/[id]` and used for poster localization during metadata saves. |
| `TMDB_READ_ACCESS_TOKEN` | Private TMDB API read access token for the server-side metadata import workflow. |
| `TMDB_LANGUAGE` | Optional TMDB metadata language, for example `de-DE` or `en-US`. |
| `TMDB_COVER_IMAGE_SIZE` | Optional TMDB cover image size, defaulting to `w500`. |
| `TMDB_BACKGROUND_IMAGE_SIZE` | Optional TMDB background image size, defaulting to `w1280`. |
| `TMDB_IMAGE_SIZE` | Deprecated shared fallback for both image types; use the two settings above. |

**Example**

```
GRAPHQL_URL=http://127.0.0.1:7100/graphql
GRAPHQL_PROXY_URL=http://127.0.0.1:3000/api/graphql-proxy
GITHUB_ID=github-client-id
GITHUB_SECRET=github-client-secret
GOOGLE_CLIENT_ID=google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=google-client-secret
NEXTAUTH_SECRET=dev-nextauth-secret
NEXTAUTH_URL=http://127.0.0.1:3000/api/auth
JWT_SECRET=dev-jwt-secret
NEXT_PUBLIC_TEST_MODE=true
NEXT_PUBLIC_TEST_USERS="tester@example.com,Tester,2"
APP_BASE_PATH=/movies
COVER_IMAGE_PATH=./development-db/coverpics
POSTER_IMAGE_PATH=./development-db/background
TMDB_READ_ACCESS_TOKEN=tmdb-v3-read-access-token
TMDB_LANGUAGE=de-DE
TMDB_COVER_IMAGE_SIZE=w500
TMDB_BACKGROUND_IMAGE_SIZE=w1280
```

### Local OAuth user seed

Production access is controlled by `videodb_users.email`. To use a real OAuth provider against a freshly seeded local database, copy `development-db/local-seed.sql.example` to the gitignored `development-db/local-seed.sql`, add your OAuth email, then initialize a fresh database with:

```bash
npm run db:start:local
```

The first `npm run db:start:local` applies Prisma migrations, loads the
committed data-only fixtures, then runs this optional SQL file. Existing
databases are not re-seeded; to initialize a fresh local database, back up
anything you need and run `npm run db:stop` before starting it again.
# Setting Up the Development Database

The database schema is managed by Prisma Migrate. `npm run db:start` starts
MySQL, applies committed migrations, and loads `seed/videodb-data.sql` on first
initialization. The original `seed/videodb.sql` remains the full legacy SQL
dump; its table definitions are not used for bootstrap.

Set `MYSQL_DATABASE` and `MYSQL_ROOT_PASSWORD` as needed, then run bootstrap
from the repository root. The default host port is `7200`; override it with
`MYSQL_PORT`. The default container runtime is Podman; set
`CONTAINER_RUNTIME=docker` to use Docker Compose:

```bash
npm run db:start
```

If a database already has tables but no Prisma migration history, bootstrap
stops without changing it. Back up and reset the local database explicitly, or
review and baseline it separately. Re-running bootstrap applies pending
migrations but does not reload fixtures into an existing migrated database.

The root `db:start` command starts only MySQL. The separate
`development-db/docker-compose.yaml` file also defines phpMyAdmin on port
`7300`; it does not load the seed SQL or replace the migration-first bootstrap.
