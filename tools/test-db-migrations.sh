#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

MIGRATIONS_DIR="$ROOT_DIR/libs/movies-prisma-lib/prisma/migrations"
CONTAINER_RUNTIME="${CONTAINER_RUNTIME:-docker}"
MYSQL_DATABASE="${MYSQL_DATABASE:-videodb}"
MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-password}"
MYSQL_PORT="${MYSQL_PORT:-7200}"
DATABASE_URL="mysql://root:${MYSQL_ROOT_PASSWORD}@127.0.0.1:${MYSQL_PORT}/${MYSQL_DATABASE}"
export DATABASE_URL

migrations=()
while IFS= read -r migration; do
  migrations+=("$migration")
done < <(find "$MIGRATIONS_DIR" -mindepth 1 -maxdepth 1 -type d -print | sort)
if [[ ${#migrations[@]} -eq 0 ]]; then
  echo "No Prisma migrations found in ${MIGRATIONS_DIR}." >&2
  exit 1
fi

container_id="$("$CONTAINER_RUNTIME" compose -f development-db/docker-compose.ci.yaml ps -q movies-service-db)"
if [[ -z "$container_id" ]]; then
  echo "MySQL is not running. Start the CI database first." >&2
  exit 1
fi
ready=false
for _ in $(seq 1 60); do
  if "$CONTAINER_RUNTIME" exec "$container_id" \
    mysqladmin ping -h 127.0.0.1 -uroot "-p${MYSQL_ROOT_PASSWORD}" --silent >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 2
done
if [[ "$ready" != true ]]; then
  echo "MySQL did not become ready in time." >&2
  exit 1
fi

test_dir="$(mktemp -d "$ROOT_DIR/.migration-test.XXXXXX")"
trap 'rm -rf "$test_dir"' EXIT

mysql() {
  "$CONTAINER_RUNTIME" exec "$container_id" mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" "$@"
}

mysql_import() {
  "$CONTAINER_RUNTIME" exec -i "$container_id" mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" "$@"
}

create_database() {
  mysql -e "DROP DATABASE IF EXISTS \`$1\`; CREATE DATABASE \`$1\`"
}

verify_migrations() {
  local database="$1"
  local expected="$2"
  local applied
  applied="$(mysql -N -B -e "SELECT COUNT(*) FROM \`${database}\`._prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL")"
  if [[ "$applied" != "$expected" ]]; then
    echo "Expected ${expected} applied migrations in ${database}, found ${applied}." >&2
    exit 1
  fi
}

verify_preserved_data() {
  local database="$1"
  local actual
  actual="$(mysql -N -B -e "SELECT name FROM \`${database}\`.homewebbridge_inventory WHERE name = 'migration-upgrade-preservation-check'")"
  if [[ "$actual" != "migration-upgrade-preservation-check" ]]; then
    echo "Migration did not preserve the representative inventory row in ${database}." >&2
    exit 1
  fi
}

verify_global_settings() {
  local database="$1"
  local actual
  actual="$(mysql -N -B -e "SELECT value FROM \`${database}\`.movies_global_settings WHERE \`key\` = 'plexIndexRefreshMinutes'")"
  if [[ "$actual" != "5" ]]; then
    echo "Expected a five-minute Plex index refresh default in ${database}, found '${actual}'." >&2
    exit 1
  fi
}

echo "Testing a fresh database against all ${#migrations[@]} migrations..."
create_database migration_test_fresh
DATABASE_URL="mysql://root:${MYSQL_ROOT_PASSWORD}@127.0.0.1:${MYSQL_PORT}/migration_test_fresh" \
  npx prisma migrate deploy --config libs/movies-prisma-lib/prisma.config.ts
verify_migrations migration_test_fresh "${#migrations[@]}"
verify_global_settings migration_test_fresh
mysql_import migration_test_fresh < seed/videodb-data.sql
seeded_rows="$(mysql -N -B -e "SELECT COUNT(*) FROM migration_test_fresh.videodb_videodata")"
if [[ "$seeded_rows" -le 0 ]]; then
  echo "Fresh-install fixtures did not create any movie rows." >&2
  exit 1
fi

if [[ ${#migrations[@]} -eq 1 ]]; then
  echo "Only one migration exists; there is no previous schema version to upgrade yet."
else
  # Each historical migration prefix is a supported starting version. Deploying
  # the full current migration set from each prefix also exercises skipped-version
  # upgrades (for example, v10 directly to v20).
  for ((origin = 0; origin < ${#migrations[@]} - 1; origin++)); do
    database="migration_test_upgrade_${origin}"
    prefix="$test_dir/migrations-$origin"
    mkdir -p "$prefix"
    for ((index = 0; index <= origin; index++)); do
      cp -R "${migrations[$index]}" "$prefix/"
    done
    cp "$MIGRATIONS_DIR/migration_lock.toml" "$prefix/"

    config="$test_dir/prisma-$origin.config.ts"
    cat > "$config" <<EOF
import { defineConfig, env } from "prisma/config";
export default defineConfig({
  schema: "$ROOT_DIR/libs/movies-prisma-lib/prisma/prisma.schema",
  migrations: { path: "$prefix" },
  datasource: { url: env("DATABASE_URL") },
});
EOF

    echo "Testing upgrade from $(basename "${migrations[$origin]}")..."
    create_database "$database"
    DATABASE_URL="mysql://root:${MYSQL_ROOT_PASSWORD}@127.0.0.1:${MYSQL_PORT}/${database}" \
      npx prisma migrate deploy --config "$config"

    # Use a deliberately minimal row that does not depend on seeded application
    # data, then verify it survives the remaining migrations.
    mysql "$database" -e "INSERT INTO homewebbridge_inventory (name) VALUES ('migration-upgrade-preservation-check')"
    DATABASE_URL="mysql://root:${MYSQL_ROOT_PASSWORD}@127.0.0.1:${MYSQL_PORT}/${database}" \
      npx prisma migrate deploy --config libs/movies-prisma-lib/prisma.config.ts
    verify_migrations "$database" "${#migrations[@]}"
    verify_preserved_data "$database"
    verify_global_settings "$database"
  done
fi
