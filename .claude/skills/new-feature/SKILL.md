---
name: new-feature
description: Recipe for adding a feature to SmartHomeProjekt end to end (for example a new sensor value, a new API endpoint, a new dashboard tile or chart, a new page or a shop change) across database, API, tests, README and frontend. Use when the user wants a new feature, or when writing the spec for such a Taskboard issue.
---

# Add a feature end to end

Go from the data to the page. Each step is its own small issue if the feature is bigger than size S.

1. **Database** `smartHomeNeue.sql` (+ `seed.js`): only if the schema changes. Add the column/table and, for an existing DB, a commented `ALTER TABLE …` line like the index note at the end. Keep `seed.js` idempotent (`INSERT IGNORE`, only fill what is missing). Schema changes are a design decision: label the issue `needs-design` unless the user already decided.
2. **API** `app.js`, inside `erstelleApp(pool)`: a route `app.get("/api/<name>", async (req, res) => { try { … } catch (err) { dbError(res, err); } })`. Read query parameters with `parseInt`, give them a default and clamp them with named constants (pattern: `/api/messwerte/live`). Every value goes through `?` placeholders. Rooms without data must still appear (`LEFT JOIN` from `Raum`).
3. **Tests** `tests/<name>.test.js` (or extend `tests/app.test.js`): Vitest + supertest with the fake pool. Cases: happy path (response = DB rows), DB error → 500 via `dbError`, defaults and clamping (assert `pool.query.mock.calls[0][1]`), invalid `raumId`. Write them first.
4. **README** `README.md`: add the endpoint to the API table (German description).
5. **Frontend** `public/<page>.html` + `public/js/<page>.js` (+ `public/css/style.css`): classic `<script>` after `common.js` (and `minichart.js` for charts). Fetch the endpoint, catch errors and show them via the page's status indicator, format numbers/dates with the German helpers in `common.js`. Charts only through `MiniChart`, no CDN. Colours from the theme (`#026773` / `#024959`, CSS variables in `style.css`). A new page also gets a link in the nav of every page.
6. **Lint config**: a new helper that other page scripts use goes into `common.js` and into `FRONTEND_GLOBALS` in `eslint.config.mjs`.
7. **Check** with the `check` skill, then look at it with `npm start` / the `run` skill (needs local MySQL + `npm run seed`).

## Who does what
- The main session decides schema, API shape and what the page shows, and writes it into the issue. If anything is open, label it `needs-design`.
- The free models (through `issue-runner`) generate steps 2–6, one file or region per call, with the `/api/statistik` route and `tests/app.test.js` as examples.
- `code-reviewer` checks the change; the `work-task` pipeline opens and merges the PR and moves the card.
