# Unvalidated proposal: run an empty collection from published Docker images

> **Not a supported installation guide.** This walkthrough has not been
> validated against a published release and fresh database. Use it only as a
> proposal until those checks are complete.

This quick start is intended for someone who wants to try Nx Movies DB locally
without cloning the repository. It uses the published UI and service images,
creates a new MySQL database, and leaves the movie collection empty. It should
not load the repository's development fixtures.

## Prerequisites

- Docker Engine and the Docker Compose plugin
- GitHub and Google OAuth client credentials (the current UI auth route
  requires both sets), with callback URLs registered for the provider(s) you
  intend to use: `http://localhost:3000/api/auth/callback/github` and/or
  `http://localhost:3000/api/auth/callback/google`
- The email address associated with that OAuth account

Images are published to GitHub Container Registry when a `v*` release tag is
published. Use the same release tag for the service and UI, for example
`v1.2.3`. The service image must include the migrations required by that
release. Images:

```text
ghcr.io/viper3400/nx-movies-db-movies-service:<release-tag>
ghcr.io/viper3400/nx-movies-db-movies-ui:<release-tag>
```

## Start the empty app

Create a new directory and save the following as `compose.yaml`. Replace
`v1.2.3` with a published release tag and provide real, private secrets and
OAuth credentials in `.env` (the example below is a template, not production
secret guidance).

```yaml
services:
  db:
    image: mysql:8.4
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD:?Set a database password}
      MYSQL_DATABASE: videodb
    volumes:
      - mysql-data:/var/lib/mysql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-p${MYSQL_ROOT_PASSWORD}"]
      interval: 5s
      timeout: 5s
      retries: 20

  migrate:
    image: ghcr.io/viper3400/nx-movies-db-movies-service:${APP_VERSION:?Set APP_VERSION}
    command: ["npx", "prisma", "migrate", "deploy", "--config", "libs/movies-prisma-lib/prisma.config.ts"]
    environment:
      DATABASE_URL: mysql://root:${MYSQL_ROOT_PASSWORD}@db:3306/videodb
    depends_on:
      db:
        condition: service_healthy

  movies-service:
    image: ghcr.io/viper3400/nx-movies-db-movies-service:${APP_VERSION:?Set APP_VERSION}
    environment:
      DATABASE_URL: mysql://root:${MYSQL_ROOT_PASSWORD}@db:3306/videodb
      DATABASE_HOST: db
      DATABASE_PORT: 3306
      DATABASE_USER: root
      DATABASE_PASSWORD: ${MYSQL_ROOT_PASSWORD}
      DATABASE_NAME: videodb
      JWT_SECRET: ${JWT_SECRET:?Set JWT_SECRET}
    ports:
      - "7100:7100"
    depends_on:
      migrate:
        condition: service_completed_successfully

  movies-ui:
    image: ghcr.io/viper3400/nx-movies-db-movies-ui:${APP_VERSION:?Set APP_VERSION}
    environment:
      GRAPHQL_URL: http://movies-service:7100/graphql
      NEXTAUTH_URL: http://localhost:3000/api/auth
      NEXTAUTH_SECRET: ${NEXTAUTH_SECRET:?Set NEXTAUTH_SECRET}
      JWT_SECRET: ${JWT_SECRET:?Set JWT_SECRET}
      GITHUB_ID: ${GITHUB_ID:-}
      GITHUB_SECRET: ${GITHUB_SECRET:-}
      GOOGLE_CLIENT_ID: ${GOOGLE_CLIENT_ID:-}
      GOOGLE_CLIENT_SECRET: ${GOOGLE_CLIENT_SECRET:-}
    ports:
      - "3000:3000"
    depends_on:
      - movies-service

volumes:
  mysql-data:
```

Create `.env` alongside `compose.yaml`:

```dotenv
APP_VERSION=v1.2.3
MYSQL_ROOT_PASSWORD=replace-with-a-long-private-database-password
JWT_SECRET=replace-with-a-long-random-shared-secret
NEXTAUTH_SECRET=replace-with-a-different-long-random-secret

# Set both provider credential pairs; register callbacks for providers you use.
GITHUB_ID=
GITHUB_SECRET=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
```

Generate private secrets, for example with `openssl rand -base64 32`. Do not
commit `.env`. Start the stack:

```bash
docker compose up -d
docker compose ps
```

The migration step creates the schema; this setup does not import the sample
movie fixture data. Open <http://localhost:3000> after the containers are
healthy.

## Allow your first sign-in

OAuth sign-in is restricted to email addresses in `videodb_users.email`; OAuth
provider setup alone does not authorize an account. Before signing in the first
time, add your OAuth email to the fresh database:

```bash
docker compose exec db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" videodb'
```

At the MySQL prompt, add an allow-list row (substitute your actual email):

```sql
INSERT INTO videodb_users (name, email)
VALUES ('Local owner', 'you@example.com');
```

Then exit MySQL and sign in through the configured provider.

## Add the first collection entry

After signing in, use the app's add-video form to enter a movie title and save
it. If metadata lookup is configured, search for the title and select a result;
otherwise enter the movie details manually. Confirm the saved title appears in
the collection. This creates the first movie record through the app and API,
not by inserting a movie row directly into MySQL.

## Stop and remove local data

Stop containers while preserving the database volume:

```bash
docker compose down
```

To permanently delete the local database and its contents, explicitly remove
the named volume:

```bash
docker compose down --volumes
```

This deletes the database, including any movie entries and the authorized-user
row. Do not use this command if you want to keep your collection.

## Validation required before publication as a supported guide

- Verify a release tag is publicly pullable and that both image tags exist
  before publishing this as the supported path.
- Validate the first-user insert against the release schema and confirm the
  app's add-video screen works with only migration-created reference data.
- Keep this local example distinct from `staging/docker-compose.yaml`, which
  requires an external database and media directories.
- Consider providing a maintained `user-docs/compose.quickstart.yaml` rather
  than duplicating an example in prose once this setup is validated.
