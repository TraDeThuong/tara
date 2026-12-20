#!/usr/bin/env bash
set -euo pipefail

# Daily PostgreSQL backup script for TARA production VPS.
# Usage: ./infra/scripts/backup-postgres.sh [/opt/tara]

APP_DIR="${1:-/opt/tara}"
ENV_FILE="${APP_DIR}/.env.prod"
BACKUP_DIR="${APP_DIR}/backups"
# shellcheck source=heartbeat.sh
. "$(dirname "$0")/heartbeat.sh"

if [ ! -f "${ENV_FILE}" ]; then
  echo "Error: ${ENV_FILE} not found." >&2
  exit 1
fi

on_exit() {
  local status=$?
  if [ "${status}" -ne 0 ]; then
    echo "[backup] Failed with exit code ${status}." >&2
    send_heartbeat "${ENV_FILE}" HEARTBEAT_BACKUP_URL /fail
  fi
}
trap on_exit EXIT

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

mkdir -p "${BACKUP_DIR}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
FILENAME="tara_prod_${TIMESTAMP}.sql.gz"
FILEPATH="${BACKUP_DIR}/${FILENAME}"

echo "[backup] Dumping PostgreSQL database '${POSTGRES_DB:-tara_prod}'..."
docker exec tara-postgres-prod pg_dump \
  -U "${POSTGRES_USER:-tara}" \
  -d "${POSTGRES_DB:-tara_prod}" \
  --no-owner \
  --no-acl \
  | gzip -9 > "${FILEPATH}"

if [ ! -s "${FILEPATH}" ]; then
  echo "[backup] Error: backup file ${FILEPATH} is empty." >&2
  rm -f "${FILEPATH}"
  exit 1
fi

echo "[backup] Created ${FILEPATH} ($(du -h "${FILEPATH}" | cut -f1))"

# Prune old local backups beyond retention window
find "${BACKUP_DIR}" -maxdepth 1 -name 'tara_prod_*.sql.gz' -type f -mtime +"${RETENTION_DAYS}" -delete

# Upload off-site to Cloudflare R2 private backup bucket when configured
if [ -n "${BACKUP_R2_BUCKET:-}" ] && [ -n "${BACKUP_R2_ENDPOINT:-}" ] && [ -n "${BACKUP_R2_ACCESS_KEY_ID:-}" ] && [ -n "${BACKUP_R2_SECRET_ACCESS_KEY:-}" ]; then
  echo "[backup] Uploading ${FILENAME} to s3://${BACKUP_R2_BUCKET}/postgres/${FILENAME}..."
  docker run --rm \
    -e AWS_ACCESS_KEY_ID="${BACKUP_R2_ACCESS_KEY_ID}" \
    -e AWS_SECRET_ACCESS_KEY="${BACKUP_R2_SECRET_ACCESS_KEY}" \
    -e AWS_DEFAULT_REGION="auto" \
    -v "${BACKUP_DIR}:/backups:ro" \
    amazon/aws-cli:latest \
    s3 cp "/backups/${FILENAME}" "s3://${BACKUP_R2_BUCKET}/postgres/${FILENAME}" \
    --endpoint-url "${BACKUP_R2_ENDPOINT}"
  echo "[backup] Off-site upload succeeded."
  send_heartbeat "${ENV_FILE}" HEARTBEAT_BACKUP_URL
else
  echo "[backup] BACKUP_R2_* not configured; kept local backup only."
fi
