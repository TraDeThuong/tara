#!/usr/bin/env bash
set -euo pipefail

# PostgreSQL restore & verification script for TARA production VPS.
# Supports restoring into a scratch verification DB (recommended for drills) or the target DB.
#
# Usage:
#   ./infra/scripts/restore-postgres.sh /opt/tara/backups/tara_prod_20261213_020000.sql.gz [target_db]

if [ $# -lt 1 ]; then
  echo "Usage: $0 <backup_file.sql.gz> [target_db_name]" >&2
  exit 1
fi

BACKUP_FILE="$1"
APP_DIR="/opt/tara"
ENV_FILE="${APP_DIR}/.env.prod"

if [ ! -f "${BACKUP_FILE}" ]; then
  echo "Error: backup file '${BACKUP_FILE}' not found." >&2
  exit 1
fi

if [ ! -f "${ENV_FILE}" ]; then
  echo "Error: ${ENV_FILE} not found." >&2
  exit 1
fi

load_env_file() {
  local file="$1"
  local line key val
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
    [[ "$line" != *=* ]] && continue
    key="${line%%=*}"
    val="${line#*=}"
    key="${key//[[:space:]]/}"
    if [[ "$val" =~ ^\"(.*)\"$ ]] || [[ "$val" =~ ^\'(.*)\'$ ]]; then
      val="${BASH_REMATCH[1]}"
    fi
    export "${key}=${val}"
  done < "$file"
}

load_env_file "${ENV_FILE}"

PG_USER="${POSTGRES_USER:-tara}"
TARGET_DB="${2:-${POSTGRES_DB:-tara_prod}}"

if [ "${TARGET_DB}" = "${POSTGRES_DB:-tara_prod}" ]; then
  echo "WARNING: Restoring directly into LIVE database '${TARGET_DB}'!"
  printf "Type the database name '%s' to confirm: " "${TARGET_DB}"
  read -r CONFIRM
  if [ "${CONFIRM}" != "${TARGET_DB}" ]; then
    echo "Aborted."
    exit 1
  fi
fi

echo "[restore] Recreating database '${TARGET_DB}'..."
docker exec tara-postgres-prod psql -U "${PG_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TARGET_DB}' AND pid <> pg_backend_pid();"
docker exec tara-postgres-prod psql -U "${PG_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
docker exec tara-postgres-prod psql -U "${PG_USER}" -d postgres -v ON_ERROR_STOP=1 -c \
  "CREATE DATABASE \"${TARGET_DB}\" OWNER \"${PG_USER}\";"

echo "[restore] Restoring from ${BACKUP_FILE}..."
gunzip -c "${BACKUP_FILE}" | docker exec -i tara-postgres-prod psql -U "${PG_USER}" -d "${TARGET_DB}" -v ON_ERROR_STOP=1 >/dev/null

echo "[restore] Verifying restored row counts:"
docker exec tara-postgres-prod psql -U "${PG_USER}" -d "${TARGET_DB}" -c \
  "SELECT 'User' AS table_name, COUNT(*) FROM \"User\" UNION ALL SELECT 'Profile', COUNT(*) FROM \"Profile\" UNION ALL SELECT 'Skill', COUNT(*) FROM \"Skill\" UNION ALL SELECT 'Project', COUNT(*) FROM \"Project\" UNION ALL SELECT 'JobDescription', COUNT(*) FROM \"JobDescription\";"

echo "[restore] Completed cleanly for '${TARGET_DB}'."
