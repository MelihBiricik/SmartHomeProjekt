---
name: plan-feature
description: Turn a feature request, refactoring goal or bug list for SmartHomeProjekt into well-cut Taskboard issues (one deliverable each, with files, acceptance criteria, priority and size) so the work-task pipeline can process them automatically. Use when the user describes something they want built ("add a CO2 value", "refactor X", "plan Y"), or asks to fill or plan the board.
---

# plan-feature: feature → Taskboard issues

Planning is Claude's job (main session). Output goes onto the board with `python3 .claude/scripts/taskboard.py create`.

## Steps
1. **Understand:** read CLAUDE.md, the relevant files (`app.js`, `public/js/<page>.js`, `smartHomeNeue.sql`) and `taskboard.py list`, so you don't duplicate open cards.
2. **Decide what you can:** endpoint paths, query parameters, German function/constant names, response shape, which existing pattern to copy (`new-feature` skill). Anything the user must decide (DB schema, what a page shows, layout, shop products/prices) becomes its own issue labelled `needs-design`, with the options written out.
3. **Cut:** one issue = one deliverable the free models can do in one go (about 1 route + its tests, or 1 page script, or one bug fix). Order the dependencies: schema before API, API (+ tests + README) before frontend, and `needs-design` before what depends on it. Mention "Depends on #n" in the body.
4. **Create** each issue with this body template:
   ```bash
   python3 .claude/scripts/taskboard.py create --title "<short English title>" \
     --body "<body>" --prio P1 --size S [--label needs-design]
   ```
   Priority: P0 = bug / blocks other work, P1 = next step, P2 = later. Size: XS (<20 lines) … L (several files).
5. **Report:** a table of the created issues (#, title, prio/size, needs-design?), and say that `/work-task` (or `/loop /work-task`) will process them.

## Body template
```
## Goal
<what and why, 1–3 sentences>

## Files
- app.js (change) / public/js/... (new/change)
- tests/... (new/change)
- Example to copy: app.js route /api/statistik, tests/app.test.js, public/js/live.js

## Acceptance criteria
- [ ] ...
- [ ] Tests for the new logic (fake pool), including defaults/clamping and DB error
- [ ] check.sh green; German identifiers/UI texts; SQL only with ? placeholders

## Agent
issue-runner   (or: main session, a design decision is needed → label needs-design)
```

Don't write code here.
