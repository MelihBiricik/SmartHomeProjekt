---
name: check
description: Run the SmartHomeProjekt gate (ESLint + Prettier + Vitest API tests) and explain or fix the failures, or start the website locally. Use after any code change, before committing, or when the user asks to test, lint, build or run the site.
---

# Check and run

```bash
.claude/scripts/check.sh     # npm run lint (ESLint + Prettier --check), then npm test (Vitest). Exit 0 = green
npm run format               # Prettier --write on all js/mjs/html/css
npm start                    # serve the site at http://localhost:3000 (needs MySQL + .env)
npm run seed                 # idempotent test data: 5 rooms, 3 sensors, 7 days of readings
```
Exit code 2 = `node_modules` is missing and `npm install` failed (no network?). Never report a check as passed that did not run. The gate needs **no** MySQL: tests inject a fake pool into `erstelleApp(pool)`.

## Reading failures
- Prettier `Code style issues found`: run `npx prettier --write <file>`.
- `no-undef` in `public/js/<page>.js`: a helper from `common.js`/`minichart.js` used across files. Add it to `FRONTEND_GLOBALS` in `eslint.config.mjs`. In `app.js`/`seed.js`: a missing `require`.
- `no-redeclare … built-in global`: a name from `FRONTEND_GLOBALS` defined in a page script. Only `common.js`/`minichart.js` may define them.
- `no-unused-vars`: delete it (top-level functions in `public/js` are exempt because other scripts or `onclick` use them).
- `'import' and 'export' may appear only with 'sourceType: module'`: browser files and `app.js`/`server.js`/`seed.js` are not modules; use classic scripts / `require`.
- Vitest `expected [...] to deeply equal [...]` on `pool.query.mock.calls`: the SQL params changed. Decide against the issue whether the test or the route is wrong; don't loosen a correct test.
- Warnings (`max-lines-per-function`, `complexity`) don't fail the gate, but new code should not add any.

To see the site: `npm start`, then use the `run` skill to open and screenshot it (needs a local MySQL with `smartHomeNeue.sql` and `npm run seed`).

Send simple errors back to the free model (`issue-runner`/`free-coder`). Fix confusing ones in the main session.
