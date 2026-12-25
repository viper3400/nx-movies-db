#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

LOCAL_SEED=false
if [[ "${1:-}" == "--local-seed" ]]; then
  LOCAL_SEED=true
elif [[ $# -gt 0 ]]; then
  echo "Usage: $0 [--local-seed]" >&2
  exit 2
fi

if [[ "$LOCAL_SEED" == true && ! -f development-db/local-seed.sql ]]; then
  echo "Create development-db/local-seed.sql from development-db/local-seed.sql.example first." >&2
  exit 1
fi

CONTAINER_RUNTIME="${CONTAINER_RUNTIME:-podman}"
MYSQL_DATABASE="${MYSQL_DATABASE:-videodb}"
MYSQL_ROOT_PASSWORD="${MYSQL_ROOT_PASSWORD:-password}"
MYSQL_PORT="${MYSQL_PORT:-7200}"
export MYSQL_DATABASE MYSQL_ROOT_PASSWORD MYSQL_PORT

if [[ ! "$MYSQL_DATABASE" =~ ^[A-Za-z0-9_]+$ ]]; then
  echo "MYSQL_DATABASE may contain only letters, digits, and underscores." >&2
  exit 1
fi

compose=("$CONTAINER_RUNTIME" compose -f development-db/docker-compose.ci.yaml)
"${compose[@]}" up -d --no-recreate movies-service-db
container_id="$("${compose[@]}" ps -q)"
if [[ -z "$container_id" ]]; then
  echo "Could not find the movies-service-db container." >&2
  exit 1
fi

ready=false
for _ in $(seq 1 120); do
  if "$CONTAINER_RUNTIME" exec "$container_id" \
    mysqladmin ping -h 127.0.0.1 -uroot "-p${MYSQL_ROOT_PASSWORD}" --silent >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 2
done
if [[ "$ready" != true ]]; then
  echo "MySQL did not become ready in time." >&2
  "$CONTAINER_RUNTIME" logs "$container_id" >&2
  exit 1
fi

"$CONTAINER_RUNTIME" exec "$container_id" mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" \
  -e "CREATE DATABASE IF NOT EXISTS \`${MYSQL_DATABASE}\`"

table_count="$("$CONTAINER_RUNTIME" exec "$container_id" mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" \
  -N -B -e "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='${MYSQL_DATABASE}' AND TABLE_TYPE='BASE TABLE'")"
migrations_exist="$("$CONTAINER_RUNTIME" exec "$container_id" mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" \
  -N -B -e "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA='${MYSQL_DATABASE}' AND TABLE_NAME='_prisma_migrations'")"

if [[ "$migrations_exist" == "0" && "$table_count" != "0" ]]; then
  cat >&2 <<EOF
The database '${MYSQL_DATABASE}' already has tables but no Prisma migration history.
No schema or data was changed. Back up and reset this local DB explicitly with
'npm run db:stop' before bootstrapping, or baseline the existing DB after reviewing it.
EOF
  exit 1
fi

export DATABASE_URL="mysql://root:${MYSQL_ROOT_PASSWORD}@127.0.0.1:${MYSQL_PORT}/${MYSQL_DATABASE}"
npx prisma migrate deploy --config libs/movies-prisma-lib/prisma.config.ts

domain_rows="$("$CONTAINER_RUNTIME" exec "$container_id" mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" \
  -N -B -e "SELECT
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.homewebbridge_inventory) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.homewebbridge_inventorydata) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.homewebbridge_usermoviesettings) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.homewebbridge_userseen) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.videodb_actors) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.videodb_genres) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.videodb_mediatypes) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.videodb_users) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.videodb_videodata) +
    (SELECT COUNT(*) FROM ${MYSQL_DATABASE}.videodb_videogenre)")"

if [[ "$domain_rows" == "0" ]]; then
  "$CONTAINER_RUNTIME" exec -i "$container_id" mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" \
    "$MYSQL_DATABASE" < seed/videodb-data.sql
  if [[ "$LOCAL_SEED" == true ]]; then
    "$CONTAINER_RUNTIME" exec -i "$container_id" mysql -uroot "-p${MYSQL_ROOT_PASSWORD}" \
      "$MYSQL_DATABASE" < development-db/local-seed.sql
  fi
  echo "Applied migrations and loaded database fixtures into '${MYSQL_DATABASE}'."
else
  echo "Applied pending migrations; fixtures were not reloaded into '${MYSQL_DATABASE}'."
fi
