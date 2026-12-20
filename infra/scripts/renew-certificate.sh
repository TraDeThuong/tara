#!/usr/bin/env bash
set -euo pipefail

# Weekly Let's Encrypt renewal for the production VPS. Also checks the certificate that Nginx really
# serves, so a renewal that never reaches visitors raises an alert too.
# Usage: ./infra/scripts/renew-certificate.sh [/opt/tara]

APP_DIR="${1:-/opt/tara}"
ENV_FILE="${APP_DIR}/.env.prod"
MIN_VALID_SECONDS=$((7 * 24 * 3600))
# shellcheck source=heartbeat.sh
. "$(dirname "$0")/heartbeat.sh"

on_exit() {
  local status=$?
  if [ "${status}" -ne 0 ]; then
    echo "[cert] Failed with exit code ${status}." >&2
    send_heartbeat "${ENV_FILE}" HEARTBEAT_CERT_URL /fail
  fi
}
trap on_exit EXIT

cd "${APP_DIR}"
echo "[cert] $(date -u +%FT%TZ) Checking for renewal..."
docker compose --env-file .env.prod -f docker-compose.prod.yml --profile certbot run --rm -T certbot renew --quiet </dev/null
docker compose --env-file .env.prod -f docker-compose.prod.yml exec -T nginx nginx -s reload </dev/null
sleep 3

DOMAIN="$(sed -n 's/^TARA_DOMAIN=//p' .env.prod | tail -n 1 | tr -d "\"'\r ")"
openssl s_client -connect 127.0.0.1:443 -servername "${DOMAIN}" </dev/null 2>/dev/null \
  | openssl x509 -noout -enddate -checkend "${MIN_VALID_SECONDS}"

send_heartbeat "${ENV_FILE}" HEARTBEAT_CERT_URL
