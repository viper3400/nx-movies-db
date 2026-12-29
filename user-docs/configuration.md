# Configuration

This reference is for administrators deploying or configuring Nx Movies DB. For
everyday use, see [Using Nx Movies DB](using-the-app.md).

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

| Variable | Purpose | Example |
| --- | --- | --- |
| `DATABASE_URL` | Prisma connection string. | `mysql://root:password@127.0.0.1:7200/videodb` |
| `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_USER`, `DATABASE_PASSWORD`, `DATABASE_NAME` | Connection settings used by the service and database adapter. Keep these consistent with `DATABASE_URL`. | `DATABASE_HOST=127.0.0.1`<br>`DATABASE_PORT=7200`<br>`DATABASE_USER=root`<br>`DATABASE_PASSWORD=replace-me`<br>`DATABASE_NAME=videodb` |
| `HOST`, `PORT` | Address and port used by the movies service. | `HOST=0.0.0.0`<br>`PORT=7100` |
| `JWT_SECRET` | Shared signing key used by the service and UI. Use the same long, private value for both services. | `replace-with-a-long-random-secret` |

For the repository's local database workflow, see the
[development database instructions](https://github.com/viper3400/nx-movies-db/blob/main/README.md#setting-up-the-development-database).

## Web app and authentication

| Variable | Purpose | Example |
| --- | --- | --- |
| `GRAPHQL_URL` | GraphQL endpoint used by the UI's server-side proxy. | `http://movies-service:7100/graphql` (shared Docker network) |
| `GRAPHQL_PROXY_URL` | Optional URL used by the browser's Apollo client. Usually leave unset to use the UI's `/api/graphql-proxy` route. | `https://movies.example.com/api/graphql-proxy` |
| `APP_BASE_PATH` | Optional URL path prefix when hosting the UI below a domain root. Configure the reverse proxy to use the same path. | `/movies` |
| `NEXTAUTH_URL` | Public URL of the authentication endpoint, including `/api/auth`. | `https://movies.example.com/api/auth` |
| `NEXTAUTH_SECRET` | Private secret used by NextAuth to sign sessions. Keep it stable across UI restarts and deployments. | `replace-with-a-long-random-secret` |
| `GITHUB_ID`, `GITHUB_SECRET` | OAuth application credentials for GitHub sign-in. | `GITHUB_ID=your-github-client-id`<br>`GITHUB_SECRET=your-github-client-secret` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth application credentials for Google sign-in. | `GOOGLE_CLIENT_ID=your-google-client-id`<br>`GOOGLE_CLIENT_SECRET=your-google-client-secret` |
| `PLEX_URL` | Base URL of the Plex Media Server, reachable from the movies UI server. | `http://plex:32400` (shared Docker network) |
| `PLEX_TOKEN` | Private Plex authentication token used by the UI server to search the library. Never expose it as a `NEXT_PUBLIC_*` variable. | `replace-with-your-private-plex-token` |

For a Docker deployment, add the values to the same `.env` file used by
`staging/docker-compose.yaml`. For example, when Plex is reachable as `plex` on
the Docker network:

```dotenv
# Plex Media Server address as seen from the movies-ui container
PLEX_URL=http://plex:32400
# Replace with a Plex token belonging to an account that can access the library
PLEX_TOKEN=replace-with-your-private-plex-token
```

If Plex runs directly on the host instead of in a container, use an address the
UI container can reach (for example, `http://host.docker.internal:32400` on
Docker Desktop, or the host's LAN address on Linux). `localhost` inside the UI
container refers to that container, not the host. For a non-Docker UI install,
use the Plex address reachable from the machine running the UI.

Both values are required. After changing them, restart the UI container or
process. If either value is missing, Plex search is unavailable and the
**Include Plex** filter is hidden.

The current UI auth route requires credentials for both GitHub and Google to be
set, even if you plan to sign in with only one provider. Register the callback
URL `<your public UI URL>/api/auth/callback/<provider>` with each provider you
intend to use (for example,
`https://movies.example.com/api/auth/callback/github`). OAuth provider setup
does not authorize users by itself: an administrator must also allow the user's
email in the application.

Sign-in is also restricted to email addresses present in the database's
`videodb_users.email` records. Configuring an OAuth provider alone does not grant
collection access.

## Images and metadata import

| Variable | Purpose | Example |
| --- | --- | --- |
| `COVER_IMAGE_PATH` | Directory containing cover image files, as seen by the UI container. | `/media/coverimages` |
| `POSTER_IMAGE_PATH` | Directory containing poster/background image files, as seen by the UI container. | `/media/posterimages` |
| `TMDB_READ_ACCESS_TOKEN` | Optional private TMDB read access token for metadata import. Do not expose it through a `NEXT_PUBLIC_*` variable. | `replace-with-your-tmdb-read-token` |
| `TMDB_LANGUAGE` | Optional metadata language. | `de-DE` |
| `TMDB_COVER_IMAGE_SIZE` | Optional TMDB cover image size; defaults to `w500`. | `w500` |
| `TMDB_BACKGROUND_IMAGE_SIZE` | Optional TMDB background image size; defaults to `w1280`. | `w1280` |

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

| Variable | Purpose | Example |
| --- | --- | --- |
| `TEST_MODE`, `NEXT_PUBLIC_TEST_MODE` | Enable stub sessions for test runs. Do not enable them for a public deployment. | `false` |
| `NEXT_PUBLIC_TEST_USERS` | Test-only fake user entries (`email,name,id,permissions`), used with test mode. | `"tester@example.com,Tester,2,20;d@example.com,Daniel,3,15"` |
| `E2E_BASE_URL` | Base URL used by the UI end-to-end tests. | `http://127.0.0.1:3000/movies` |
| `NEXT_OUTPUT` | Selects the Next.js build output (`standalone`, `server`, or `export`). | `standalone` |
| `APP_VERSION` | Optional override for the version returned by the API. | `dev` |

`CI` and `NODE_ENV` are normally set by the environment and do not need to be
added to a typical deployment `.env` file.
