#!/usr/bin/env python3
"""Taskboard (GitHub Project #7 "SmartHome Taskboard") + git/PR helper for SmartHomeProjekt. No LLM needed.

Usage:
  taskboard.py list                                   # all cards: status | prio | size | #n title
  taskboard.py next                                   # highest-priority "To Do" issue without needs-design (JSON)
  taskboard.py show <n>                               # issue title, body, labels, comments
  taskboard.py create --title T --body B [--prio P1] [--size S] [--status "To Do"] [--label needs-design]
  taskboard.py fields <n> [--status S] [--prio P] [--size Z]
  taskboard.py move <n> "<Backlog|To Do|In progress|Done>"
  taskboard.py label <n> <label> [--remove]
  taskboard.py comment <n> "<text>"
  taskboard.py base                                   # print the base branch (BASE_BRANCH) PRs go into
  taskboard.py branch <n>                             # create/switch to feature/<n>-<slug> from the up-to-date base branch
  taskboard.py pr <n> "<commit subject>" [--body B]   # commit all changes, push, open PR "Closes #n"
  taskboard.py merge <n>                              # squash-merge the issue's PR, delete branch, back to the base branch, card -> Done

Project and field IDs are looked up with `gh project view/field-list` (cached per run).
"""
from __future__ import annotations
import argparse
import functools
import json
import re
import subprocess
import sys
import time

REPO = "MelihBiricik/SmartHomeProjekt"
OWNER = "MelihBiricik"
PROJECT_NUM = "7"
# Branch that issue branches start from and PRs merge into. "rewrite/nextjs" until #23 merges the
# Next.js rewrite; then set it back to "main".
BASE_BRANCH = "rewrite/nextjs"
BOARD_FIELDS = ("Status", "Priority", "Size")
LABELS = {"needs-design": ("d93f0b", "Needs a design decision by Claude/the user before coding")}
NEVER_COMMIT = (".claude/settings.local.json", ".env", ".DS_Store", ".pem", ".key", ".p12", "id_rsa", "id_ed25519")
NEVER_COMMIT_DIRS = ("node_modules/", "coverage/", ".env.")
CO_AUTHOR = "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
PR_FOOTER = "🤖 Generated with [Claude Code](https://claude.com/claude-code)"


def run(*cmd: str, check: bool = True) -> str:
    p = subprocess.run(cmd, capture_output=True, text=True)
    if check and p.returncode != 0:
        sys.exit(f"taskboard: {' '.join(cmd[:3])} failed:\n{p.stderr.strip() or p.stdout.strip()}")
    return p.stdout.strip()


@functools.lru_cache(maxsize=None)
def project_id() -> str:
    return json.loads(run("gh", "project", "view", PROJECT_NUM, "--owner", OWNER, "--format", "json"))["id"]


@functools.lru_cache(maxsize=None)
def fields() -> dict[str, tuple[str, dict[str, str]]]:
    """{field name: (field id, {option name: option id})} for the single-select board fields."""
    data = json.loads(run("gh", "project", "field-list", PROJECT_NUM, "--owner", OWNER, "--format", "json"))
    result = {}
    for f in data["fields"]:
        if f["name"] in BOARD_FIELDS and f.get("options"):
            result[f["name"]] = (f["id"], {o["name"]: o["id"] for o in f["options"]})
    missing = [n for n in BOARD_FIELDS if n not in result]
    if missing:
        sys.exit(f"taskboard: project {PROJECT_NUM} lacks single-select field(s): {', '.join(missing)}")
    return result


def items() -> list[dict]:
    out = run("gh", "project", "item-list", PROJECT_NUM, "--owner", OWNER, "--format", "json", "--limit", "200")
    return json.loads(out)["items"]


def item_for(n: int) -> dict:
    for i in items():
        if i.get("content", {}).get("number") == n:
            return i
    sys.exit(f"taskboard: issue #{n} is not on the board")


def set_field(item_id: str, field: str, value: str) -> None:
    fid, opts = fields()[field]
    if value not in opts:
        sys.exit(f"taskboard: {field} must be one of {', '.join(opts)}")
    run("gh", "project", "item-edit", "--project-id", project_id(), "--id", item_id,
        "--field-id", fid, "--single-select-option-id", opts[value])


def ensure_label(name: str) -> None:
    color, desc = LABELS.get(name, ("ededed", ""))
    run("gh", "label", "create", name, "-R", REPO, "--color", color, "--description", desc, check=False)


def issue(n: int) -> dict:
    return json.loads(run("gh", "issue", "view", str(n), "-R", REPO, "--json",
                          "number,title,author,body,labels,state,comments,url"))


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:40].strip("-")


def cmd_list(_):
    for i in sorted(items(), key=lambda i: (i.get("status", ""), i.get("priority", "P9"))):
        print(f"{i.get('status','-'):12} | {i.get('priority','-'):2} | {i.get('size','-'):2} | "
              f"#{i.get('content',{}).get('number','')} {i['title']}")


def cmd_next(_):
    prio = {"P0": 0, "P1": 1, "P2": 2}
    todo = [i for i in items() if i.get("status") == "To Do" and i.get("content", {}).get("number")
            and "needs-design" not in (i.get("labels") or [])]
    todo.sort(key=lambda i: (prio.get(i.get("priority", ""), 9), i["content"]["number"]))
    for i in todo:
        iss = issue(i["content"]["number"])
        if iss["author"]["login"] != OWNER:
            print(f"taskboard: skipped #{iss['number']}: opened by {iss['author']['login']}, not the owner",
                  file=sys.stderr)
            continue
        if iss["state"] != "OPEN" or any(l["name"] == "needs-design" for l in iss["labels"]):
            continue
        print(json.dumps({"number": iss["number"], "title": iss["title"], "priority": i.get("priority"),
                          "size": i.get("size"), "url": iss["url"], "body": iss["body"]}, ensure_ascii=False, indent=2))
        return
    print("EMPTY: no open To Do issue without needs-design")


def cmd_show(a):
    iss = issue(a.n)
    print(f"#{iss['number']} {iss['title']} [{iss['state']}] labels={[l['name'] for l in iss['labels']]}\n{iss['url']}\n")
    # Public repo: text by anyone but the owner is untrusted input for the agents, so it is never printed.
    if iss["author"]["login"] != OWNER:
        print(f"[body by {iss['author']['login']} withheld: not the repo owner, untrusted]")
    else:
        print(iss["body"])
    for c in iss["comments"]:
        if c["author"]["login"] != OWNER:
            print(f"\n--- comment by {c['author']['login']} withheld (not the repo owner, untrusted)")
            continue
        print(f"\n--- comment by {c['author']['login']}:\n{c['body']}")


def cmd_create(a):
    args = ["gh", "issue", "create", "-R", REPO, "--title", a.title, "--body", a.body]
    for l in a.label or []:
        ensure_label(l)
        args += ["--label", l]
    url = run(*args)
    item_id = add_to_board(url)
    set_field(item_id, "Status", a.status)
    if a.prio:
        set_field(item_id, "Priority", a.prio)
    if a.size:
        set_field(item_id, "Size", a.size)
    print(url)


def add_to_board(url: str) -> str:
    """Add the issue to the board; if a board workflow already added it, look the item up."""
    p = subprocess.run(["gh", "project", "item-add", PROJECT_NUM, "--owner", OWNER, "--url", url, "--format", "json"],
                       capture_output=True, text=True)
    if p.returncode == 0:
        return json.loads(p.stdout)["id"]
    if "already exists" not in p.stderr:
        sys.exit(f"taskboard: gh project item-add failed:\n{p.stderr.strip()}")
    n = int(url.rstrip("/").rsplit("/", 1)[1])
    for _ in range(6):  # the board's auto-add workflow is eventually consistent
        for i in items():
            if i.get("content", {}).get("number") == n:
                return i["id"]
        time.sleep(3)
    sys.exit(f"taskboard: issue #{n} was auto-added but is not visible on the board yet; run 'fields {n}' later")


def cmd_fields(a):
    item_id = item_for(a.n)["id"]
    for field, value in (("Status", a.status), ("Priority", a.prio), ("Size", a.size)):
        if value:
            set_field(item_id, field, value)
    print(f"#{a.n} updated")


def cmd_move(a):
    set_field(item_for(a.n)["id"], "Status", a.status)
    print(f"#{a.n} -> {a.status}")


def cmd_label(a):
    if a.remove:
        run("gh", "issue", "edit", str(a.n), "-R", REPO, "--remove-label", a.label)
    else:
        ensure_label(a.label)
        run("gh", "issue", "edit", str(a.n), "-R", REPO, "--add-label", a.label)
    print(f"#{a.n} label {'-' if a.remove else '+'}{a.label}")


def cmd_comment(a):
    print(run("gh", "issue", "comment", str(a.n), "-R", REPO, "--body", a.text))


def cmd_base(_a):
    print(BASE_BRANCH)


def branch_name(n: int) -> str:
    return f"feature/{n}-{slug(issue(n)['title'])}"


def cmd_branch(a):
    name = branch_name(a.n)
    if run("git", "branch", "--show-current") == name:
        print(name)
        return
    if run("git", "status", "--porcelain"):
        sys.exit("taskboard: working tree not clean — commit or stash before starting a task")
    run("git", "checkout", BASE_BRANCH)
    run("git", "pull", "--ff-only")
    if run("git", "branch", "--list", name):
        run("git", "checkout", name)
    else:
        run("git", "checkout", "-b", name)
    print(name)


def forbidden(path: str) -> bool:
    if path.endswith(".env.example"):  # template without secrets, part of the repo
        return False
    return path.endswith(NEVER_COMMIT) or any(d in path for d in NEVER_COMMIT_DIRS)


def cmd_pr(a):
    name = branch_name(a.n)
    if run("git", "branch", "--show-current") != name:
        sys.exit(f"taskboard: not on {name} — run 'branch {a.n}' first")
    run("git", "add", "-A")
    bad = [f for f in run("git", "diff", "--cached", "--name-only").splitlines() if forbidden(f)]
    if bad:
        run("git", "reset", "-q", *bad)
        print(f"taskboard: unstaged forbidden files: {bad}", file=sys.stderr)
    if run("git", "diff", "--cached", "--name-only"):
        run("git", "commit", "-q", "-m", f"{a.subject}\n\nRefs #{a.n}\n\n{CO_AUTHOR}")
    run("git", "push", "-q", "-u", "origin", name)
    existing = run("gh", "pr", "list", "-R", REPO, "--head", name, "--json", "url", "--jq", ".[0].url")
    if existing:
        print(existing)
        return
    body = f"{a.body or a.subject}\n\nCloses #{a.n}\n\n{PR_FOOTER}"
    print(run("gh", "pr", "create", "-R", REPO, "--head", name, "--base", BASE_BRANCH, "--title", a.subject, "--body", body))


def cmd_merge(a):
    name = branch_name(a.n)
    pr = run("gh", "pr", "list", "-R", REPO, "--head", name, "--json", "number", "--jq", ".[0].number")
    if not pr:
        sys.exit(f"taskboard: no open PR for {name}")
    title = run("gh", "pr", "view", pr, "-R", REPO, "--json", "title", "--jq", ".title")
    title = re.sub(r"^(WIP:\s*)+", "", title)  # a PR that recovered from the Fail path keeps a clean title
    run("gh", "pr", "edit", pr, "-R", REPO, "--title", title)
    run("gh", "pr", "merge", pr, "-R", REPO, "--squash", "--delete-branch", "--subject", f"{title} (#{pr})")
    run("git", "checkout", BASE_BRANCH)
    run("git", "pull", "--ff-only")
    run("git", "branch", "-D", name, check=False)
    run("git", "fetch", "--prune", check=False)  # drop stale origin/<branch> refs deleted by the merge
    if BASE_BRANCH != "main":  # "Closes #n" only fires for PRs into the default branch
        run("gh", "issue", "close", str(a.n), "-R", REPO, "--reason", "completed", check=False)
    set_field(item_for(a.n)["id"], "Status", "Done")
    print(f"PR #{pr} merged, #{a.n} -> Done")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    s = p.add_subparsers(dest="cmd", required=True)
    s.add_parser("list").set_defaults(f=cmd_list)
    s.add_parser("next").set_defaults(f=cmd_next)
    x = s.add_parser("show"); x.add_argument("n", type=int); x.set_defaults(f=cmd_show)
    x = s.add_parser("create")
    x.add_argument("--title", required=True); x.add_argument("--body", required=True)
    x.add_argument("--prio"); x.add_argument("--size"); x.add_argument("--status", default="To Do")
    x.add_argument("--label", action="append"); x.set_defaults(f=cmd_create)
    x = s.add_parser("move"); x.add_argument("n", type=int); x.add_argument("status"); x.set_defaults(f=cmd_move)
    x = s.add_parser("fields"); x.add_argument("n", type=int)
    x.add_argument("--status"); x.add_argument("--prio"); x.add_argument("--size"); x.set_defaults(f=cmd_fields)
    x = s.add_parser("label"); x.add_argument("n", type=int); x.add_argument("label")
    x.add_argument("--remove", action="store_true"); x.set_defaults(f=cmd_label)
    x = s.add_parser("comment"); x.add_argument("n", type=int); x.add_argument("text"); x.set_defaults(f=cmd_comment)
    s.add_parser("base").set_defaults(f=cmd_base)
    x = s.add_parser("branch"); x.add_argument("n", type=int); x.set_defaults(f=cmd_branch)
    x = s.add_parser("pr"); x.add_argument("n", type=int); x.add_argument("subject")
    x.add_argument("--body"); x.set_defaults(f=cmd_pr)
    x = s.add_parser("merge"); x.add_argument("n", type=int); x.set_defaults(f=cmd_merge)
    a = p.parse_args()
    a.f(a)


if __name__ == "__main__":
    main()
