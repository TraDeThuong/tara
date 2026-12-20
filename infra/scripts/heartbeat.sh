#!/usr/bin/env bash
# Sourced by the cron scripts. Reports a job result to a Better Stack heartbeat (`DEC-067`).
# Usage: send_heartbeat <env-file> <VARIABLE_NAME> [/fail]
# Never fails the calling job: an unset URL is skipped and a network error is only logged.

send_heartbeat() {
  local env_file="$1" name="$2" suffix="${3:-}" url
  url="$(sed -n "s/^${name}=//p" "${env_file}" | tail -n 1 | tr -d "\"'\r ")"
  if [ -z "${url}" ]; then
    echo "[heartbeat] ${name} is not set; skipped."
    return 0
  fi
  if curl -fsS -m 10 --retry 3 -o /dev/null "${url}${suffix}" 2>/dev/null; then
    echo "[heartbeat] ${name}${suffix} sent."
  else
    echo "[heartbeat] Could not send ${name}${suffix}." >&2
  fi
}
