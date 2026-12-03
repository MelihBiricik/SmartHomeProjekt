#!/usr/bin/env bash
# Gate for SmartHomeProjekt (Next.js rewrite): lint (ESLint + Prettier), typecheck (tsc),
# tests (Vitest, in-memory SQLite) and a production build (next build).
# Exit 0 = green, 1 = a step failed, 2 = dependencies missing.
# Needs no secrets and no database file. Usage: .claude/scripts/check.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ ! -d node_modules ]; then
  echo "check: installing dependencies…"
  npm install --no-audit --no-fund >/dev/null || { echo "check: npm install failed" >&2; exit 2; }
fi

echo "--- lint ---"
npm run --silent lint || { echo "LINT FAILED"; exit 1; }

echo "--- typecheck ---"
npm run --silent typecheck || { echo "TYPECHECK FAILED"; exit 1; }

echo "--- tests ---"
npm test --silent || { echo "TESTS FAILED"; exit 1; }

echo "--- build ---"
log=$(mktemp)
npm run --silent build >"$log" 2>&1 || { tail -40 "$log"; echo "BUILD FAILED"; exit 1; }

echo "check: green"
