# Developer setup

This guide covers the local repository workflow for Nx Movies DB: start the
database and app, choose normal OAuth or test-mode authentication, run browser
end-to-end tests, and preview this documentation.

## Prerequisites and install

You will need Git, Node.js/npm (use the version in the repository's
`.mise.toml` when using mise), and either Podman with Compose support or Docker
with the Compose plugin. Python is only needed to preview the documentation.

From the repository root:

```bash
npm ci
cp .env.example .env
```

Review `.env` before starting the apps. It contains development placeholders;
do not use those values for a public deployment or commit real credentials.

## Start MySQL

`npm run db:start` starts the local MySQL container, applies Prisma migrations,
and loads the committed development fixtures the first time the database is
initialized. The default container runtime is Podman and the database is
available on `127.0.0.1:7200`.

```bash
# Podman (default)
npm run db:start
npm run db:ps
```

To use Docker instead:

```bash
CONTAINER_RUNTIME=docker npm run db:start
docker compose -f development-db/docker-compose.ci.yaml ps
```

The bootstrap script also accepts `MYSQL_PORT`, `MYSQL_DATABASE`, and
`MYSQL_ROOT_PASSWORD` overrides. Keep them consistent with the database
connection values in `.env`.

The bootstrap loads fixtures only into an empty, newly migrated database.
Re-running it applies pending migrations but does not reload fixtures. If it
stops because the database has tables but no Prisma migration history, back up
and investigate before resetting anything.

## Run the app with normal OAuth authentication

Normal mode uses the configured GitHub or Google OAuth provider, and the
database must authorize the account's email in `videodb_users.email`.

1. In `.env`, set `TEST_MODE=false` and `NEXT_PUBLIC_TEST_MODE=false`, set both
   the GitHub and Google client IDs and secrets (the current auth route requires
   both), and register the callback URL for the provider you plan to use. The
   default app base path is `/movies`, so the callback is
   typically `http://localhost:3000/movies/api/auth/callback/github` or
   `http://localhost:3000/movies/api/auth/callback/google`. If you change
   `APP_BASE_PATH`, update the callback URL to match.
2. For a fresh local database, copy
   `development-db/local-seed.sql.example` to the gitignored
   `development-db/local-seed.sql`, replace the example email with your OAuth
   account email, then initialize the DB using `npm run db:start:local`.
   This optional SQL runs only on first initialization, after migrations and
   fixtures. If your database already exists, add/authorize your email using
   your normal database administration workflow; re-running bootstrap does
   not apply the local seed file to an existing database.
3. Start the service and UI:

   ```bash
   npm run dev:all
   ```

Open <http://localhost:3000/movies> with the default `.env` base path. To stop
the app, stop the `dev:all` process with `Ctrl+C`.

## Run in test mode

Test mode supplies synthetic users and does not require a real OAuth sign-in.
The workspace's e2e launcher configures a normal user (`tester@example.com`,
owner ID `2`) and an admin (`d@example.com`, owner ID `3`), along with the
test-mode variables and local service defaults:

```bash
npm run db:start
npm run dev:e2e
```

Open <http://localhost:3000>. The default stub account is `tester@example.com`
(display name `Tester`, owner ID `2`). Serenity/JS user-management scenarios
select the configured identity with the `movies-e2e-user` cookie. Their
Playwright setup supplies a synthetic response from the NextAuth session
endpoint; the app's server-side user-management authorization still runs
normally. Keep test mode limited to local development and automated tests; do
not enable it in a public deployment.

## Run browser end-to-end tests

Start the fixture-backed database and the test-mode service/UI as above. In
another terminal, run:

```bash
npm run test:e2e
```

The tests use Playwright configuration at
`apps/movies-ui/playwright.config.ts` and default to
`http://localhost:3000`. Start the test command only after the database, service,
and UI are ready. The e2e tests create and modify data, so use the local test
database rather than a database containing valuable data.

To stop and remove the Podman test database and its volume:

```bash
npm run db:stop
```

For Docker, the package cleanup script is Podman-specific; stop and remove the
same Compose project explicitly:

```bash
docker compose -f development-db/docker-compose.ci.yaml down -v
```

The `-v` option deletes the local database volume and its contents.
`docs/workflows/e2e.md` has the detailed stack and environment notes.

## Preview the user documentation

The documentation source is `user-docs/`; `zensical.toml` configures the local
site. Use a Python virtual environment so the documentation tools stay separate
from the Node workspace:

```bash
python3 -m venv .venv-docs
source .venv-docs/bin/activate
python -m pip install -r requirements-docs.txt
zensical serve
```

Open the local address printed by Zensical (normally
<http://127.0.0.1:8000>). Changes to Markdown files are previewed by the local
server. Build with `zensical build --strict` to check the documentation build;
the docs workflow uses that command for its manual build.
