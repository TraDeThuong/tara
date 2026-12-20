#!/usr/bin/env bash
set -euo pipefail

# Hourly disk check for the production VPS: alerts when the root disk is too full.
# Usage: ./infra/scripts/check-disk.sh [/opt/tara]

APP_DIR="${1:-/opt/tara}"
MAX_USED_PERCENT="${MAX_USED_PERCENT:-80}"
# shellcheck source=heartbeat.sh
. "$(dirname "$0")/heartbeat.sh"

USED_PERCENT="$(df -P / | awk 'NR == 2 { sub("%", "", $5); print $5 }')"
echo "[disk] $(date -u +%FT%TZ) ${USED_PERCENT}% used (limit ${MAX_USED_PERCENT}%)"

if [ "${USED_PERCENT}" -lt "${MAX_USED_PERCENT}" ]; then
  send_heartbeat "${APP_DIR}/.env.prod" HEARTBEAT_DISK_URL
else
  send_heartbeat "${APP_DIR}/.env.prod" HEARTBEAT_DISK_URL /fail
fi
