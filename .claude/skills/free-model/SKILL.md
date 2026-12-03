---
name: free-model
description: When and how to hand work to free OmniRoute models instead of Claude in SmartHomeProjekt. Use before writing boilerplate or routine code, or when the user asks to use the free/OmniRoute models.
---

# Free models via OmniRoute

OmniRoute runs locally (`http://localhost:20128/v1`, OpenAI-compatible). Claude Code itself stays on the Claude subscription; the free models are only called through `.claude/scripts/omniroute.py`.

## Routing rule
| Claude (main session / sonnet) | Free model (via `issue-runner` / `free-coder`) |
|---|---|
| Planning, splitting features into tasks | New API routes modelled on an existing one |
| DB schema, API shape and UX decisions | Vitest + supertest tests from a written list of cases |
| Code review (`code-reviewer`, sonnet) | Page scripts and HTML/CSS modelled on existing pages |
| Specs for board issues (`work-task`, `plan-feature`) | Boilerplate, renames, seed data, small bug fixes |
| Debugging hard SQL, test or runtime errors | First drafts of README sections and comments |

GitHub and board work needs no model at all; it runs through `.claude/scripts/taskboard.py`.

Agents still show `model: haiku/sonnet` because a Claude Code subagent must run on a Claude model. `free-coder` uses haiku only as a thin wrapper that calls OmniRoute; the code itself comes from the free models.

Rule of thumb: if you can describe the change exactly in 3–5 sentences and point to an example file, give it to the free model.

## Calling it directly
```bash
python3 .claude/scripts/omniroute.py --models                                              # what's available
python3 .claude/scripts/omniroute.py "<task>" app.js:200-235                                # get code back
python3 .claude/scripts/omniroute.py --apply --out tests/statistik.test.js "<task>" tests/app.test.js
python3 .claude/scripts/omniroute.py --region app.js:228-240 "<add route X after /api/statistik>" app.js:1-30
```
Output comes as `=== FILE: <path> ===` blocks. `--apply` only writes into `public/`, `tests/` and the root server/config files (`app.js`, `server.js`, `seed.js`, `smartHomeNeue.sql`, `README.md`, `package.json`, `eslint.config.mjs`, `vitest.config.mjs`). Always apply through an agent that reads, writes and runs `check.sh`; never trust the output unchecked.

## Safety
- Free providers may log prompts: never send keys, `.env`, `settings.local.json` or DB passwords. The script refuses secret files.
- Free models are weaker: always run `code-reviewer` before committing their code (SQL injection is the main risk here).
- If OmniRoute is down or the key is missing, the script exits with a clear error. Fall back to Claude (haiku) and tell the user.

## Config
- `OMNIROUTE_MODEL` in `.claude/settings.json` (comma-separated fallback chain)
- `OMNIROUTE_API_KEY` in `.claude/settings.local.json` (gitignored)
