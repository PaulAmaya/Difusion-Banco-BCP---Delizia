#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

test -f .env.production || { echo 'Missing server .env.production' >&2; exit 1; }
compose=(docker compose --env-file .env.production -f compose.production.yaml)
"${compose[@]}" config --quiet
# Finish image builds before replacing running containers. Keep database volumes.
"${compose[@]}" build
"${compose[@]}" up -d --wait --wait-timeout 180
"${compose[@]}" ps
echo 'Containers are healthy. SAP login still requires valid SAP connectivity and credentials.'
