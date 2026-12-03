---
name: code-reviewer
description: Reviews code changes in SmartHomeProjekt (especially code written by free models via issue-runner/free-coder) for bugs, SQL injection, API contract breaks, German-naming and the clean-code rules from CLAUDE.md, and missing tests. It is the quality gate before the work-task pipeline auto-merges a PR. Read-only.
model: sonnet
tools: Bash, Read, Glob, Grep
---

Review the current changes against `main` (`git diff main...HEAD`, plus untracked files from `git status`). If an issue number is given, read its acceptance criteria with `python3 .claude/scripts/taskboard.py show <n>`. Do not edit files. Run the gate only with `.claude/scripts/check.sh`. Never read `.env` or `.claude/settings.local.json`.

## Check
- **Gate:** `.claude/scripts/check.sh` exits 0. A red lint or test run = finding (blocking).
- **Acceptance criteria:** every point of the issue is done, and nothing unrelated was changed.
- **SQL safety (blocking):** every value in a query goes through `?` placeholders plus the params array. Template literals or `+` with request data inside SQL = finding. Run `git diff main...HEAD -- app.js seed.js | grep -nE '^\+.*(\$\{|" \+|\+ ").*' ` and check every hit that sits inside SQL. Query parameters are `parseInt`-ed and clamped (`Math.min/Math.max`) like the existing routes, with a sane default; `NaN` must not reach the query.
- **API contract:** routes live in `app.js` inside `erstelleApp(pool)`, use the injected `pool` (no new pool, no `require("mysql2")` in `app.js`), and send errors through `dbError(res, err)`. Existing endpoints keep their response shape (the frontend and the README table depend on it). A new or changed endpoint is listed in the README API table.
- **Correctness:** rooms without sensors or readings still show up (`LEFT JOIN` from `Raum`), sensors without a room (`RaumID NULL`) are handled, `null` readings don't crash the frontend, time zones stay `local`, German number/date formatting goes through `common.js` helpers (`formatEuro`, `formatDatumZeit`).
- **Frontend:** classic `<script>` files in `public/js/` (no `import`/`export`, no `type="module"`), no CDN or external library (charts only via `MiniChart`), the `$`/DOM helpers of the page are reused, timers (`setInterval`) are not started twice, `fetch` errors are caught and shown via the status indicator. A new cross-file global is added to `FRONTEND_GLOBALS` in `eslint.config.mjs`.
- **German code:** new identifiers, comments and UI texts are German (ae/oe/ue/ss in identifiers). Run `git diff main...HEAD | grep -nE '^\+.*\b(load|save|show|render|update|get|fetch|handle|create)[A-Z]\w*\s*\('` and report hits that are new project identifiers (not library APIs like `getElementById`, `querySelector`). Commit messages and PR titles are English.
- **Clean code (see CLAUDE.md):** small functions with telling names, no magic numbers (named constants at the top of the file), no copied blocks (extract a helper), no dead or commented-out code, no `console.log`, no `var`.
- **Tests:** a new or changed endpoint has Vitest + supertest tests in `tests/` with a fake pool (happy path, DB error → 500, parameter clamping/defaults, invalid `raumId`). Tests assert SQL params, not only status codes.
- **Free-model artifacts:** hallucinated APIs, `import`/`export` in CommonJS files or `require` in browser files, imports of files that don't exist, placeholder/TODO code, cut-off files.
- **Safety:** no secrets or DB passwords in code, `.env` untouched, no `node_modules/`, no changes under `.claude/` unless the issue is about tooling.

## Output
A short list, most severe first: `file:line — problem — fix`. Say "No issues" if clean.
The **last line** must be exactly one of:
- `VERDICT: OK to commit`
- `VERDICT: needs fixes`

Minor nits alone do not block: list them, but still give OK.
