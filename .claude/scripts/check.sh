#!/usr/bin/env bash
# Gate for SmartHomeProjekt: lint (ESLint + Prettier) and API tests (Vitest + supertest, fake DB pool).
# Exit 0 = green, 1 = lint or tests failed, 2 = dependencies missing.
# Needs no MySQL server. Usage: .claude/scripts/check.sh
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ ! -d node_modules ]; then
  echo "check: installing dependencies…"
  npm install --no-audit --no-fund >/dev/null || { echo "check: npm install failed" >&2; exit 2; }
fi

echo "--- lint ---"
npm run --silent lint || { echo "LINT FAILED"; exit 1; }

echo "--- tests ---"
npm test --silent || { echo "TESTS FAILED"; exit 1; }

echo "check: green"
