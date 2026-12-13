#!/bin/sh
set -eu

: "${TARA_DOMAIN:?TARA_DOMAIN must be set}"

CERT_PATH="/etc/letsencrypt/live/${TARA_DOMAIN}/fullchain.pem"
KEY_PATH="/etc/letsencrypt/live/${TARA_DOMAIN}/privkey.pem"

if [ -f "${CERT_PATH}" ] && [ -f "${KEY_PATH}" ]; then
  echo "[nginx] Found TLS certificate for ${TARA_DOMAIN}; enabling HTTPS proxy."
  TEMPLATE="/etc/nginx/tara-templates/tara-https.conf.template"
else
  echo "[nginx] No TLS certificate found at ${CERT_PATH}; starting HTTP-only mode for ACME bootstrap."
  TEMPLATE="/etc/nginx/tara-templates/tara-http.conf.template"
fi

envsubst '${TARA_DOMAIN}' < "${TEMPLATE}" > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'
