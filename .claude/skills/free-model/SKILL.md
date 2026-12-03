---
name: free-model
description: When and how to hand work to free OmniRoute models instead of Claude in SmartHomeProjekt. Use before writing boilerplate or routine code, or when the user asks to use the free/OmniRoute models.
---

# Free models via OmniRoute

OmniRoute runs locally (`http://localhost:20128/v1`, OpenAI-compatible). Claude Code itself stays on the Claude subscription; the free models are only called through `.claude/scripts/omniroute.py`.

## Routing rule
| Claude (main session / sonnet) | Free model (via `issue-runner` / `free-coder`) |
|---|---|
| Planning, splitting features into tasks | New route handlers and query functions modelled on an existing one |
| DB schema, API shape and UX decisions | Vitest tests (in-memory SQLite) from a written list of cases |
| Code review (`code-reviewer`, sonnet) | Components, pages and CSS modules modelled on existing ones |
| Specs for board issues (`work-task`, `plan-feature`) | Boilerplate, renames, seed data, small bug fixes |
| Debugging hard SQL, test or runtime errors | First drafts of README sections and comments |

GitHub and board work needs no model at all; it runs through `.claude/scripts/taskboard.py`.

Agents still show `model: haiku/sonnet` because a Claude Code subagent must run on a Claude model. `free-coder` uses haiku only as a thin wrapper that calls OmniRoute; the code itself comes from the free models.

Rule of thumb: if you can describe the change exactly in 3–5 sentences and point to an example file, give it to the free model.

## Calling it directly
```bash
python3 .claude/scripts/omniroute.py --models                                              # what's available
python3 .claude/scripts/omniroute.py "<task>" src/lib/queries.ts:1-40                         # get code back
python3 .claude/scripts/omniroute.py --apply --out src/app/api/stats/route.test.ts "<task>" src/app/api/rooms/route.test.ts
python3 .claude/scripts/omniroute.py --region src/lib/queries.ts:80-120 "<add getStats after getLatest>" src/db/schema.ts:1-40
```
Output comes as `=== FILE: <path> ===` blocks. `--apply` only writes into `src/`, `messages/`, `scripts/`, `drizzle/`, `.github/` and the root files `README.md`, `package.json`, `next.config.ts`, `drizzle.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.mts`, never secret file names. Always apply through an agent that reads, writes and runs `check.sh`; never trust the output unchecked.

## Safety
- Free providers may log prompts: never send keys, `.env`, `settings.local.json` or DB passwords. The script refuses secret files.
- Free models are weaker: always run `code-reviewer` before committing their code (missing auth, unvalidated input and outdated Next.js APIs are the main risks here).
- If OmniRoute is down or the key is missing, the script exits with a clear error. Fall back to Claude (haiku) and tell the user.

## Config
- `OMNIROUTE_MODEL` in `.claude/settings.json` (comma-separated fallback chain)
- `OMNIROUTE_API_KEY` in `.claude/settings.local.json` (gitignored)
