# Configuration

Nx Movies DB reads its runtime settings from environment variables. For a local
checkout, create a root `.env` file from the committed example:

```bash
cp .env.example .env
```

Edit `.env` for your environment. You can also use a gitignored `.env.local`
for local-only overrides. Never commit real passwords, OAuth credentials, API
tokens, or signing secrets.

The root [`.env.example`](https://github.com/viper3400/nx-movies-db/blob/main/.env.example)
shows the available variables and development examples. The guide below
describes the settings most deployments need.

## Database and service

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Prisma connection string, for example `mysql://user:password@host:3306/videodb`. |
| `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME` | Connection settings used by the service and database adapter. Keep these consistent with `DATABASE_URL`. |
| `HOST`, `PORT` | Address and port used by the movies service. The service container listens on port `7100`. |
| `JWT_SECRET` | Shared signing key used by the service and UI. Set a long, private value and use the same value for both services. |

For the repository's local database workflow, see the
[development database instructions](https://github.com/viper3400/nx-movies-db/blob/main/README.md#setting-up-the-development-database).

## Web app and authentication

| Variable | Purpose |
| --- | --- |
| `GRAPHQL_URL` | GraphQL endpoint used by the UI's server-side proxy, such as `http://movies-service:7100/graphql` on a shared container network. |
| `GRAPHQL_PROXY_URL` | Optional URL used by the browser's Apollo client. Usually leave this unset to use the UI's `/api/graphql-proxy` route. |
| `APP_BASE_PATH` | Optional URL path prefix when hosting the UI below a domain root, for example `/movies`. Configure the reverse proxy to use the same path. |
| `NEXTAUTH_URL` | Public URL of the authentication endpoint, including `/api/auth`, for example `https://movies.example.com/api/auth`. |
| `NEXTAUTH_SECRET` | Private secret used by NextAuth to sign sessions. Keep it stable across UI restarts and deployments. |
| `GITHUB_ID`, `GITHUB_SECRET` | OAuth application credentials for GitHub sign-in. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth application credentials for Google sign-in. |

The current UI auth route requires credentials for both GitHub and Google to be
set, even if you plan to sign in with only one provider. Register the callback
URL `<your public UI URL>/api/auth/callback/<provider>` with each provider you
intend to use (for example,
`https://movies.example.com/api/auth/callback/github`).

Sign-in is also restricted to email addresses present in the database's
`videodb_users.email` records. Configuring an OAuth provider alone does not grant
collection access.

## Images and metadata import

| Variable | Purpose |
| --- | --- |
| `COVER_IMAGE_PATH` | Directory containing cover image files, as seen by the UI container. |
| `POSTER_IMAGE_PATH` | Directory containing poster/background image files, as seen by the UI container. |
| `TMDB_READ_ACCESS_TOKEN` | Optional private TMDB read access token for metadata import. Do not expose it through a `NEXT_PUBLIC_*` variable. |
| `TMDB_LANGUAGE` | Optional metadata language, such as `en-US` or `de-DE`. |
| `TMDB_COVER_IMAGE_SIZE` | Optional cover image size; defaults to `w500`. |
| `TMDB_BACKGROUND_IMAGE_SIZE` | Optional background image size; defaults to `w1280`. |

When using `staging/docker-compose.yaml`, set `COVER_IMAGES_HOST_PATH` and
`POSTER_IMAGES_HOST_PATH` to the host directories to mount. The container paths
default to `/media/coverimages` and `/media/posterimages`; set
`COVER_IMAGE_PATH` and `POSTER_IMAGE_PATH` only if you use different container
paths.

`TMDB_IMAGE_SIZE` is a deprecated shared fallback. Prefer the separate cover
and background size settings.

## Staging image deployment

The staging Compose file requires image tags and host media directories:

```dotenv
MOVIES_SERVICE_VERSION=v1.0.0
MOVIES_UI_VERSION=v1.0.0
COVER_IMAGES_HOST_PATH=/srv/movies/covers
POSTER_IMAGES_HOST_PATH=/srv/movies/posters
```

Choose a service image version that includes the database migrations needed by
the UI release. The Compose deployment runs Prisma migrations before starting
the service.

`MOVIES_SERVICE_HOST_PORT` and `MOVIES_UI_HOST_PORT` optionally change the
published host ports; their defaults are `7100` and `3000`.

## Local development and testing

These settings are mainly for development or automated tests:

| Variable | Purpose |
| --- | --- |
| `TEST_MODE`, `NEXT_PUBLIC_TEST_MODE` | Enable stub sessions for test runs. Do not enable them for a public deployment. |
| `NEXT_PUBLIC_TEST_USERS` | Test-only fake user entries, used with test mode. |
| `E2E_BASE_URL` | Base URL used by the UI end-to-end tests. |
| `NEXT_OUTPUT` | Selects the Next.js build output (`standalone`, `server`, or `export`). |
| `APP_VERSION` | Optional override for the version returned by the API. |

`CI` and `NODE_ENV` are normally set by the environment and do not need to be
added to a typical deployment `.env` file.
