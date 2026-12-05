#!/usr/bin/env python3
"""Send a coding task to OmniRoute free models and print the answer.

Usage:
  .claude/scripts/omniroute.py "<task>" [file ...]
  .claude/scripts/omniroute.py --apply "<task>" [file ...]   # write the returned files (src/, messages/, scripts/, drizzle/, .github/, root config files)
  .claude/scripts/omniroute.py --apply --out <path> "<task>" [file ...]
        # one target file: also accepts an answer without the '=== FILE:' header (single code block)
  .claude/scripts/omniroute.py --region <path>:<start>-<end> "<task>" [context ...]
        # large files: send only lines start-end, the model returns their replacement, the script splices it in
  Context files may be excerpts too: <path>:<start>-<end>.
  .claude/scripts/omniroute.py --models          # list models available on OmniRoute

Env (set in .claude/settings.json / settings.local.json):
  OMNIROUTE_BASE_URL  default http://localhost:20128/v1
  OMNIROUTE_API_KEY   required (keep it in settings.local.json, never commit)
  OMNIROUTE_MODEL     comma-separated model IDs, tried in order (fallback chain)
  OMNIROUTE_REGION_FIRST  substring of the model tried first for --region (default "glm": in tests
                      only glm-5.2 returned code for excerpts, deepseek/kimi answered with prose/JSON)
"""
from __future__ import annotations
import json
import os
import re
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("OMNIROUTE_BASE_URL", "http://localhost:20128/v1").rstrip("/")
KEY = os.environ.get("OMNIROUTE_API_KEY", "")
MODELS = [m.strip() for m in os.environ.get("OMNIROUTE_MODEL", "").split(",") if m.strip()]

SYSTEM = (
    "You are an expert TypeScript developer working on 'ITSol SmartHome', a school project website: "
    "Next.js 16 App Router with TypeScript strict (noUncheckedIndexedAccess), React 19, SQLite through "
    "better-sqlite3 + Drizzle ORM, zod for every input, next-intl for German/English UI, Auth.js for login. "
    "Localhost only. Layout: src/app/ (pages, route handlers src/app/api/**/route.ts), src/components/, "
    "src/lib/ (queries.ts, api-error.ts, env.ts, format helpers), src/db/ (schema.ts, client.ts with "
    "createDb(path) and getDb()), messages/de.json + messages/en.json, scripts/ (tsx scripts). "
    "IDENTIFIERS AND COMMENTS ARE ENGLISH (camelCase functions, PascalCase components/types). "
    "UI TEXT NEVER IN CODE: every visible string is a next-intl key that exists in BOTH messages/de.json and "
    "messages/en.json. Numbers, dates and Euro prices through the locale-aware helpers in src/lib. "
    "Route handlers stay thin: parse query/body with a zod schema (coerce, default, min/max clamp; invalid "
    "input -> 400), call a query function from src/lib that takes the db as its first parameter, return "
    "NextResponse.json; catch errors with apiError(err) (logs details server-side, returns {error, code}). "
    "Database access only with the Drizzle query builder; the sql`` tag only with bound values, never "
    "sql.raw or string concatenation with input. Read configuration only through src/lib/env.ts, never "
    "process.env elsewhere. No dangerouslySetInnerHTML, no CDN; charts use Recharts through "
    "the shared ReadingsChart component. Prefer Server Components; 'use client' only where state or effects are needed. "
    "Tests: Vitest, next to the code as *.test.ts, with createDb(':memory:') and route handlers called "
    "directly with new Request(...); assert the response body and the DB state. "
    "Style: double quotes, semicolons, 2-space indent, printWidth 100. Small functions with names that say "
    "what they do, no magic numbers (named constants), no copied code, no dead code, no TODOs, no "
    "console.log (console.error on the server and console.warn in the browser are allowed), no 'any'. "
    "Follow the style of the files you are given. "
    "You have NO tools and cannot read files: everything you need is in this message, so answer with code "
    "right away. "
)
FORMAT_FILES = (
    "Reply ONLY with complete file contents. For each file output a line "
    "'=== FILE: <relative path> ===' followed by the full file in a fenced code block. "
    "No explanations unless explicitly asked."
)
FORMAT_REGION = (
    "You get a CODE SNIPPET and a change request. Rewrite the snippet so that it fulfils the request and "
    "reply with the complete rewritten snippet as plain source code in ONE fenced code block — nothing "
    "before or after it: no plan, no 'I'll read the file', no tool call, no JSON, no diff. Keep the original "
    "indentation and every line the request does not change. Never use '...' placeholders. Example: snippet\n"
    "```\n    get a() { return 1; }\n}\n```\nrequest 'add getter b' -> reply\n"
    "```js\n    get a() { return 1; }\n\n    get b() { return 2; }\n}\n```"
)
WRITE_ROOTS = ("src", "messages", "scripts", "drizzle", ".github")
WRITE_FILES = ("README.md", "package.json", "next.config.ts", "drizzle.config.ts", "tsconfig.json",
               "eslint.config.mjs", "vitest.config.mts")
SPEC_RE = re.compile(r"^(.+?):(\d+)-(\d+)$")


class RouteError(Exception):
    pass


def die(msg: str) -> None:
    print(f"omniroute: {msg}", file=sys.stderr)
    sys.exit(1)


def request(path: str, body: dict | None = None) -> dict:
    req = urllib.request.Request(
        BASE + path,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {KEY}", "Content-Type": "application/json"},
        method="POST" if body is not None else "GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        raise RouteError(f"HTTP {e.code}: {e.read().decode(errors='replace')[:300]}")
    except urllib.error.URLError as e:
        raise RouteError(f"cannot reach {BASE} ({e.reason}). Is OmniRoute running?")
    except TimeoutError:
        raise RouteError("timed out")


def allowed_targets() -> str:
    return ", ".join([r + "/" for r in WRITE_ROOTS] + list(WRITE_FILES))


def main() -> None:
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__)
        return
    if not KEY:
        die("OMNIROUTE_API_KEY is not set (put it in .claude/settings.local.json under env).")
    if args[0] == "--models":
        try:
            for m in request("/models").get("data", []):
                print(m.get("id"))
        except RouteError as e:
            die(str(e))
        return
    if not MODELS:
        die("OMNIROUTE_MODEL is not set. Run with --models to see options.")

    apply, out, region = False, None, None
    while args and args[0] in ("--apply", "--out", "--region"):
        flag = args.pop(0)
        if flag == "--apply":
            apply = True
        elif not args:
            die(f"{flag} needs a value")
        elif flag == "--out":
            out = args.pop(0)
        else:
            region = read_spec(args.pop(0))
            if not region[1]:
                die("--region needs <path>:<start>-<end>")
            if not writable(region[0]):
                die(f"--region: {region[0]} is outside {allowed_targets()}")
    if not args:
        die("missing task")
    task, files = args[0], args[1:]
    parts = [task]
    if region:
        path, rng, text = region
        parts[0] = f"Change request: {task}"
        parts.append(f"\nCODE SNIPPET:\n```\n{text}\n```")
    context = [read_spec(f) for f in files]
    for path, rng, text in context:
        if region:
            parts.append(f"\nRelated code (read-only, do not output it):\n```\n{text}\n```")
        else:
            label = f"{path} lines {rng[0]}-{rng[1]} (context only)" if rng else path
            parts.append(f"\n=== FILE: {label} ===\n```\n{text}\n```")
    system = SYSTEM + (FORMAT_REGION if region else FORMAT_FILES)
    messages = [
        {"role": "system", "content": system},
        {"role": "user", "content": "\n".join(parts)},
    ]
    size = len(system) + len(messages[1]["content"])
    limit = int(os.environ.get("OMNIROUTE_MAX_PROMPT_CHARS", "6000"))  # cfp/ models reject larger prompts
    if size > limit:
        sizes = ", ".join(f"{p}={len(t)}" for p, _, t in ([region] if region else []) + context)
        die(f"prompt is {size} chars, limit {limit}. Split the task: one output file per call, "
            f"fewer/smaller example files, or --region / <path>:<start>-<end> excerpts "
            f"(sizes: task={len(task)}, {sizes})")

    for model in region_order(MODELS) if region else MODELS:
        try:
            # max_tokens: some providers (Cloudflare) default to a tiny limit and truncate whole files
            resp = request("/chat/completions", {"model": model, "temperature": 0.2, "max_tokens": 8192,
                                                 "messages": messages})
            choice = resp["choices"][0]
            content = choice["message"]["content"]
            if isinstance(content, list):  # content parts instead of a plain string
                content = "".join(p.get("text", "") if isinstance(p, dict) else str(p) for p in content)
            if not content or not content.strip() or "[object Object]" in content:
                raise RouteError("empty or malformed answer")
            if choice.get("finish_reason") == "length":
                raise RouteError("answer truncated (finish_reason=length)")
            if content.count("```") % 2:
                raise RouteError("answer truncated (unclosed code block)")
            if region:
                body = region_body(content, region[2])
            elif apply:
                plan = files_to_write(content, out)
        except (RouteError, KeyError, IndexError, TypeError) as e:
            print(f"omniroute: {model} failed ({e}), trying next…", file=sys.stderr)
            if os.environ.get("OMNIROUTE_DEBUG") and "content" in locals():
                print(f"--- raw answer of {model} ---\n{content}\n---", file=sys.stderr)
            continue
        print(f"omniroute: answered by {model}", file=sys.stderr)
        if region:
            splice_region(region, body)
        elif apply:
            for path, text in plan:
                write_file(path, text)
        else:
            print(content)
        return
    die("all models failed: " + ", ".join(MODELS))


FILE_RE = re.compile(r"^=== FILE: (.+?) ===\s*\n```[\w.+-]*\n(.*?)\n```", re.S | re.M)
BLOCK_RE = re.compile(r"^```[\w.+-]*\n(.*?)\n```", re.S | re.M)
PLACEHOLDER_RE = re.compile(r"^\s*(//|<!--|/\*)?\s*\.\.\.\s*(-->|\*/)?\s*$", re.M)


def region_order(models: list[str]) -> list[str]:
    """For --region: move the models matching OMNIROUTE_REGION_FIRST to the front, keep the rest in order."""
    first = os.environ.get("OMNIROUTE_REGION_FIRST", "glm").strip()
    if not first:
        return models
    return [m for m in models if first in m] + [m for m in models if first not in m]


def read_spec(spec: str) -> tuple[str, tuple[int, int] | None, str]:
    """'path' -> whole file; 'path:start-end' -> those lines (1-based, inclusive)."""
    m = SPEC_RE.match(spec)
    path, rng = (m.group(1), (int(m.group(2)), int(m.group(3)))) if m and not os.path.exists(spec) else (spec, None)
    if not readable(path):
        die(f"refusing to send {path}: outside the repo or a secrets file")
    try:
        with open(path, encoding="utf-8-sig") as fh:
            lines = fh.read().split("\n")
    except OSError as e:
        die(f"cannot read {path}: {e}")
    if rng:
        if not 1 <= rng[0] <= rng[1] <= len(lines):
            die(f"{spec}: range outside 1-{len(lines)}")
        return path, rng, "\n".join(lines[rng[0] - 1:rng[1]])
    return path, None, "\n".join(lines)


SECRET_RE = re.compile(r"(^|/)(\.env(\..*)?|settings\.local\.json|.*\.(pem|key|p12)|id_(rsa|ed25519).*)$")


def readable(path: str) -> bool:
    """Only files inside the repo (not .git/) that are not secrets may be sent to the free models."""
    repo = os.path.realpath(os.path.join(os.path.dirname(__file__), "..", ".."))
    real = os.path.realpath(path)
    inside = real.startswith(repo + os.sep) and not real.startswith(os.path.join(repo, ".git") + os.sep)
    return inside and not SECRET_RE.search(real)


def writable(path: str) -> str | None:
    """Real path if the file lies under an allowed directory or is an allowed root file, else None."""
    real = os.path.realpath(path)
    if SECRET_RE.search(real):
        return None
    for root in WRITE_ROOTS:
        if real.startswith(os.path.realpath(root) + os.sep):
            return real
    if real in (os.path.realpath(f) for f in WRITE_FILES):
        return real
    return None


def write_file(path: str, body: str) -> None:
    real = writable(path)
    if not real:
        print(f"omniroute: skipped {path} (outside {allowed_targets()})", file=sys.stderr)
        return
    os.makedirs(os.path.dirname(real), exist_ok=True)
    with open(real, "w", encoding="utf-8") as fh:
        fh.write(body.rstrip("\n") + "\n")
    print(f"omniroute: wrote {path} ({body.count(chr(10)) + 1} lines)", file=sys.stderr)


def single_block(content: str) -> str | None:
    """The one code block of a header-less answer (the largest if the model added small extras)."""
    blocks = BLOCK_RE.findall(content)
    return max(blocks, key=len) if blocks else None


CODE_KEYS = ("new_text", "replacement_text", "replacement", "new_code", "code", "text", "content")


def unwrap_json(body: str | None) -> str | None:
    """Some models answer with a tool call ('mcp_edit' + JSON) instead of code; take the code out of it."""
    if body is None:
        return None
    start, end = body.find("{"), body.rfind("}")
    head = body[:start].strip() if start >= 0 else ""
    # a JS block starting with '{' or containing braces is code; only a bare name or nothing may precede JSON
    if start < 0 or (head and not re.fullmatch(r"[\w.-]+", head)):
        return body
    try:
        data = json.loads(body[start:end + 1])
    except ValueError:
        return body
    if body[end + 1:].strip():
        return body
    stack = [data]
    while stack:
        item = stack.pop()
        if isinstance(item, dict):
            for key in CODE_KEYS:
                if isinstance(item.get(key), str):
                    return item[key]
            stack.extend(item.values())
        elif isinstance(item, list):
            stack.extend(item)
    raise RouteError("answer is JSON, not code")


def files_to_write(content: str, out: str | None) -> list[tuple[str, str]]:
    """(path, body) pairs from '=== FILE: path ===' blocks; with --out also a header-less single block."""
    blocks = [(p.strip().strip("`"), b) for p, b in FILE_RE.findall(content)]
    if out:
        mine = [b for p, b in blocks if os.path.realpath(p) == os.path.realpath(out)]
        body = mine[0] if mine else (blocks[0][1] if len(blocks) == 1 else unwrap_json(single_block(content)))
        if body is None:
            raise RouteError("no code block in the answer")
        result = [(out, body)]
    elif not blocks:
        raise RouteError("no '=== FILE: <path> ===' + code block in the answer (use --out <path>)")
    else:
        result = blocks
    for path, body in result:
        if writable(path) and PLACEHOLDER_RE.search(body):
            raise RouteError(f"{path} contains '...' placeholder lines")
    return result


def brace_balance(code: str) -> tuple[int, int]:
    return code.count("{") - code.count("}"), code.count("(") - code.count(")")


def region_body(content: str, original: str) -> str:
    body = unwrap_json(single_block(content))
    if body is None:
        raise RouteError("no code block in the answer")
    if brace_balance(body) != brace_balance(original):
        raise RouteError("replacement changes the brace balance of the excerpt (lines dropped or added)")
    if PLACEHOLDER_RE.search(body):
        raise RouteError("'...' placeholder lines in the answer")
    return body


def splice_region(region: tuple[str, tuple[int, int], str], body: str) -> None:
    """Replace lines start-end of the file with the model's code."""
    path, (start, end), _ = region
    with open(path, encoding="utf-8-sig") as fh:
        lines = fh.read().split("\n")
    lines[start - 1:end] = body.rstrip("\n").split("\n")
    with open(path, "w", encoding="utf-8") as fh:
        fh.write("\n".join(lines))
    print(f"omniroute: replaced {path} lines {start}-{end} with {body.count(chr(10)) + 1} lines", file=sys.stderr)


if __name__ == "__main__":
    main()
