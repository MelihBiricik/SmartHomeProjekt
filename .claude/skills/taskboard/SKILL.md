---
name: taskboard
description: Create, list, show and move tasks on the GitHub Project "Taskboard" for SmartHomeProjekt (repo MelihBiricik/SmartHomeProjekt), and open/merge the PR for a task. Use when the user wants to see the board, add a task/issue, change a task's status, priority, size or labels, or when another skill (work-task, plan-feature) needs board/git operations.
---

# Taskboard (GitHub Project #7 "SmartHome Taskboard")

All board, issue, branch, commit and PR work goes through one script, with no agent and no LLM tokens:

```bash
python3 .claude/scripts/taskboard.py <command>
```

| Command | What it does |
|---|---|
| `list` | All cards: status, priority, size, number, title |
| `next` | JSON of the highest-priority open **To Do** issue without `needs-design` (P0 > P1 > P2, then the lowest number); prints `EMPTY: …` if there is none |
| `show <n>` | Title, body, labels and comments of issue #n |
| `create --title T --body B --prio P1 --size S [--status "To Do"] [--label needs-design]` | New issue, added to the board with its fields set; prints the URL |
| `fields <n> [--status S] [--prio P] [--size Z]` | Change several fields at once |
| `move <n> "<Backlog\|To Do\|In progress\|Done>"` | Change the status |
| `label <n> <label> [--remove]` | Add or remove a label (creates `needs-design` if missing) |
| `comment <n> "<text>"` | Comment on the issue |
| `base` | Print the base branch (`BASE_BRANCH`, `rewrite/nextjs` until #23) |
| `branch <n>` | Fresh `feature/<n>-<slug>` from the up-to-date base branch (needs a clean tree) |
| `pr <n> "<subject>" [--body B]` | `git add -A` (never `settings.local.json`, `.env`, `.DS_Store` or `node_modules/`), commit with Co-Authored-By, push, open a PR into the base branch with `Closes #n` |
| `merge <n>` | Squash-merge that PR, delete the branch, go back to the base branch, close the issue, card → Done |

The repo, project number and base branch are at the top of the script (`REPO`, `PROJECT_NUM`, `BASE_BRANCH`). The project ID and the field/option IDs are looked up with `gh project view/field-list` at runtime, so nothing has to be copied by hand. The board needs single-select fields **Status** (Backlog, To Do, In progress, Done), **Priority** (P0, P1, P2) and **Size** (XS, S, M, L, XL).

Use the body template from the `plan-feature` skill. One task = one deliverable the free models can finish in one go.
