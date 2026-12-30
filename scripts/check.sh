#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
node --test tests/*.cjs
python3 -m http.server 8275 --bind 127.0.0.1 --directory docs > /dev/null 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
curl --retry 8 --retry-delay 1 --retry-connrefused --silent --fail http://127.0.0.1:8275/ >/dev/null
kill -0 "$server"
node tests/browser/studio.cjs
node tests/browser/enhance.cjs
if [[ "${CHECK_WEBKIT:-0}" = 1 ]]; then
  BROWSER=webkit node tests/browser/studio.cjs
  BROWSER=webkit node tests/browser/enhance.cjs
fi
