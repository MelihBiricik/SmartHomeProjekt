---
name: work-task
model: sonnet
description: Automatic pipeline that pulls the next issue from the SmartHomeProjekt Taskboard and takes it all the way to a merged PR. Spec by Claude Sonnet and code by the free OmniRoute models (issue-runner), check.sh gate, Claude Sonnet review (code-reviewer), auto-merge, card to Done. Use when the user says "work on the board", "next task", "do issue #n", "process the Taskboard", or runs /work-task (alone or via /loop /work-task). Optional argument: an issue number.
---

# work-task: one Taskboard issue, end to end

The main session only coordinates and keeps its own context small. It runs a few script commands and starts two agents, **one level deep** (agents must not start agents; their reports would not reach the caller). Board/git steps use `python3 .claude/scripts/taskboard.py`. Don't ask the user anything during the run.

Agents run in the background: after starting one, **wait for its report (Yield)** before the next step. A missing report is not a failure; wait for it.

## 0. Pick
- Argument given → that issue. Otherwise `taskboard.py next`. `EMPTY: …` → report "queue empty" and stop (in `/loop`, end the loop).
- `git status --short` must be empty and the branch must be the base branch (`taskboard.py base`; `rewrite/nextjs` until #23); otherwise stop and report.
- `taskboard.py move <n> "In progress"`

## 1. Implement (issue-runner: Sonnet + free models)
Start the `issue-runner` agent with: `First read .claude/agents/issue-runner.md and follow it (it may be newer than your loaded definition). Implement issue #<n>`. Use the same prefix for `Fix review findings …`, so rule changes apply without restarting Claude Code. Wait for its report.
- `parked` → next issue (in `/loop`), done.
- `blocked` → go to **Fail**.
- `pr <url>` → step 2.

## 2. Review (code-reviewer, Sonnet)
The issue branch is checked out. Start `code-reviewer`: `First read .claude/agents/code-reviewer.md and follow it. Review the changes for issue #<n> (branch vs the base branch: git diff $(python3 .claude/scripts/taskboard.py base)...HEAD)`. Wait for its report.
- `VERDICT: OK to commit` → step 3.
- `VERDICT: needs fixes` → start `issue-runner`: `Fix review findings for issue #<n>: <findings>`, wait, and review again **once**. Still not OK → **Fail**.

## 3. Merge
Run `.claude/scripts/check.sh` once yourself (it must exit 0), then `taskboard.py merge <n>`. That squash-merges into the base branch, deletes the branch, returns to the base branch, closes the issue (PRs into a non-default branch don't auto-close) and moves the card to **Done**.

## 4. Record (so a new chat can pick up the history)
A later session only sees GitHub and the repo, not this chat. After every merge, on the base branch:
1. **Closing comment**: `taskboard.py comment <n> "<text>"` with exactly these sections (short bullets, no chat narrative):
   ```
   ## Outcome (PR #<pr>)
   - Built: <classes/files and behaviour, one line each>
   - Code by: <models>; hand fixes: <what and why, or none>
   ## Review
   - <each blocking finding and how it was fixed, or "passed first time">
   ## Decisions later issues must respect
   - <API contracts, constructor signatures, gotchas, or "none">
   ## Open follow-ups
   - <non-blocking nits/bugs, with the follow-up issue number if one was created, or "none">
   ```
2. **Follow-up issues**: a non-blocking finding that is a real bug (wrong behaviour, not style) gets its own card: `taskboard.py create --title … --body … --prio P2 --size S` with Goal / Files / Acceptance criteria like the other issues. Style nits are only listed in the comment.
3. **CLAUDE.md**: if the issue added a class, changed a constructor/event/contract, or finished a milestone, update the "Current state" section (and "Design decisions" if a contract changed), then `git commit -m "Update CLAUDE.md after #<n>"` and `git push` on the base branch. Skip when nothing architectural changed.

## Fail
`taskboard.py comment <n> "Pipeline stopped: <reason, check errors or review findings>, branch <name>, PR <url or none>, what is done and what is missing"`, then `git checkout $(python3 .claude/scripts/taskboard.py base)`. The card stays **In progress** and the PR stays open for a human. In `/loop`, continue with the next issue.

## Report (one short block)
`#<n> <title> → merged <PR url>` / `blocked: …` / `parked`, plus code by <model>, hand fixes and open nits.

## Rules
- An issue is not finished until step 4 is done; never skip the closing comment.
- Never merge with a red check or without an OK verdict. Never force-push. Never touch `.claude/settings.local.json`.
- Don't edit tooling (`.claude/`, CLAUDE.md) while an issue branch is checked out, because `taskboard.py pr` commits everything in the tree. Make tooling changes on the base branch between issues.
- One issue per `/work-task` run; `/loop /work-task` works through the queue.
