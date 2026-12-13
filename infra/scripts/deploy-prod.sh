#!/usr/bin/env bash
set -euo pipefail

# Executed on the production VPS by `.github/workflows/deploy.yml`.
# Required env vars: OWNER_LC, IMAGE_TAG, RUN_SEED, GHCR_PULL_TOKEN.

APP_DIR="${1:-/opt/tara}"
cd "${APP_DIR}"

if [ ! -f .env.prod ]; then
  echo "Missing ${APP_DIR}/.env.prod on VPS. Copy .env.prod.example and fill production secrets first." >&2
  exit 1
fi

: "${OWNER_LC:?OWNER_LC is required}"
: "${IMAGE_TAG:?IMAGE_TAG is required}"
RUN_SEED="${RUN_SEED:-false}"

if [ -z "${GHCR_PULL_TOKEN:-}" ] && [ ! -t 0 ]; then
  IFS= read -r GHCR_PULL_TOKEN || true
fi
: "${GHCR_PULL_TOKEN:?GHCR_PULL_TOKEN is required}"

chmod +x infra/nginx/entrypoint.sh infra/scripts/*.sh

printf '%s\n' "${GHCR_PULL_TOKEN}" | docker login ghcr.io -u "${OWNER_LC}" --password-stdin

export TARA_API_IMAGE="ghcr.io/${OWNER_LC}/tara-api:${IMAGE_TAG}"
export TARA_WEB_IMAGE="ghcr.io/${OWNER_LC}/tara-web:${IMAGE_TAG}"

echo "[deploy] Pulling ${TARA_API_IMAGE} and ${TARA_WEB_IMAGE}..."
docker compose --env-file .env.prod -f docker-compose.prod.yml pull api web
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d postgres redis

echo "[deploy] Waiting for PostgreSQL to accept connections..."
PG_READY=false
for _ in $(seq 1 30); do
  if docker compose --env-file .env.prod -f docker-compose.prod.yml exec -T postgres pg_isready </dev/null >/dev/null 2>&1; then
    PG_READY=true
    break
  fi
  sleep 2
done

if [ "${PG_READY}" != "true" ]; then
  echo "[deploy] PostgreSQL did not become ready in time." >&2
  exit 1
fi

echo "[deploy] Running Prisma migrations..."
docker compose --env-file .env.prod -f docker-compose.prod.yml run --rm --no-deps api ./node_modules/.bin/prisma migrate deploy

if [ "${RUN_SEED}" = "true" ]; then
  echo "[deploy] Seeding initial OWNER account..."
  docker compose --env-file .env.prod -f docker-compose.prod.yml run --rm --no-deps api tsx prisma/seed.ts
fi

echo "[deploy] Updating api & web containers..."
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --remove-orphans

echo "[deploy] Recreating nginx so updated reverse-proxy templates are re-rendered..."
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --force-recreate --no-deps nginx

echo "[deploy] Verifying /health and /healthz through Nginx..."
for _ in $(seq 1 20); do
  if (curl -fsS -k https://127.0.0.1/health >/dev/null 2>&1 && curl -fsS -k https://127.0.0.1/healthz >/dev/null 2>&1) \
    || (curl -fsS http://127.0.0.1/health >/dev/null 2>&1 && curl -fsS http://127.0.0.1/healthz >/dev/null 2>&1); then
    echo "[deploy] Health checks passed for ${IMAGE_TAG}!"
    docker compose --env-file .env.prod -f docker-compose.prod.yml ps
    docker image prune -f >/dev/null 2>&1 || true
    exit 0
  fi
  sleep 3
done

echo "[deploy] Health check failed after deploy; recent logs:" >&2
docker compose --env-file .env.prod -f docker-compose.prod.yml logs --tail=50 api web nginx >&2
exit 1
