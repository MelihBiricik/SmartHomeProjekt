---
name: check
description: Run the SmartHomeProjekt gate (ESLint + Prettier, tsc typecheck, Vitest, next build) and explain or fix the failures, or start the website locally. Use after any code change, before committing, or when the user asks to test, lint, typecheck, build or run the site.
---

# Check and run

```bash
.claude/scripts/check.sh     # lint (ESLint + prettier --check) → typecheck (tsc) → test (Vitest) → build (next build). Exit 0 = green
npm run format               # Prettier --write on ts/tsx/js/mjs/json/css
npm run dev                  # dev server at http://127.0.0.1:3000
npm run build && npm start   # production build, served at http://127.0.0.1:3000
```
Exit code 2 = `node_modules` is missing and `npm install` failed (no network?). Never report a check as passed that did not run. The gate needs **no** secrets and no DB file: tests use `createDb(":memory:")`, and `src/lib/env.ts` validates lazily so `next build` runs without `.env.local`. Later issues add `npm run db:migrate` (#5), `npm run seed` (#6) and `npm run create-admin` (#13).

## Reading failures
- Prettier `Code style issues found`: run `npx prettier --write <file>`.
- tsc `Object is possibly 'undefined'` (TS18048/TS2532): `noUncheckedIndexedAccess` is on. Handle the missing case (early return, `?? default`, zod), don't silence it with `!`.
- tsc on `params`/`searchParams`/`cookies()`/`headers()`: in Next 16 they are async. `const { id } = await params`.
- ESLint `react-hooks/*`: fix the dependency list or move the logic; don't disable the rule.
- ESLint `@next/next/no-html-link-for-pages`: use `next/link` (or the next-intl `Link`).
- Build `Dynamic server usage` / `used cookies` during prerender: the page reads request data; mark it `export const dynamic = "force-dynamic"` or move the read into a client/route handler.
- Build `Missing environment variable`: something reads env at import time. Read it through `getEnv()` inside the function.
- next-intl `MISSING_MESSAGE`: the key is missing in one of `messages/de.json` / `messages/en.json`. Add it to both.
- Vitest `expected … to deeply equal …` on a response body or DB row: decide against the issue whether the test or the code is wrong; don't loosen a correct test.
- Warnings (`max-lines-per-function`, `complexity`) don't fail the gate, but new code should not add any.

To see the site: `npm run dev`, then use the `run` skill to open and screenshot it.

Send simple errors back to the free model (`issue-runner`/`free-coder`). Fix confusing ones in the main session.
