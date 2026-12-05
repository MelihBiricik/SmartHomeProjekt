---
name: new-feature
description: Recipe for adding a feature to SmartHomeProjekt end to end (for example a new sensor value, a new API endpoint, a new dashboard tile or chart, a new page or a shop change) across database, API, tests, i18n, README and frontend. Use when the user wants a new feature, or when writing the spec for such a Taskboard issue.
---

# Add a feature end to end

Go from the data to the page. Each step is its own small issue if the feature is bigger than size S.

1. **Database** `src/db/schema.ts` → `npx drizzle-kit generate` → a new migration in `drizzle/` (+ `scripts/seed.ts`): only if the schema changes. Keep the seed idempotent (insert only what is missing). Schema changes are a design decision: label the issue `needs-design` unless the user already decided.
2. **Query function** in `src/lib/` (e.g. `src/lib/queries.ts`): `export function getX(db: Db, input: XInput)`, Drizzle query builder only, typed result. Rooms without data must still appear (left join from rooms).
3. **Route handler** `src/app/api/<name>/route.ts`: a zod schema for query/body (`z.coerce.number().int().min(A).max(B).default(C)`, named constants for A/B/C), `safeParse` → 400 on failure, call the query function with `getDb()`, return `NextResponse.json`, `catch (err) { return apiError(err); }`.
4. **Auth**: decide whether the route/page is public. If not, make sure `src/proxy.ts` covers its path (admin-only paths need the admin role).
5. **Tests** `<file>.test.ts` next to the code, written first: `createDb(":memory:")`, seed the rows the case needs, call the handler with `new Request("http://localhost/api/<name>?…")` or the query function directly. Cases: happy path (body), invalid input → 400, defaults and clamping, unauthenticated → 401 / wrong role → 403 (once auth exists).
6. **i18n**: every visible text as a key in both `messages/de.json` and `messages/en.json`. Numbers/dates/prices via `formatPrice`/`formatDateTime`.
7. **Frontend** `src/app/<page>/page.tsx` (Server Component) + `src/components/<Name>.tsx` (`"use client"` only if it polls, holds state or handles events). Client fetches catch errors and show them in the status indicator; polling uses `setInterval` in `useEffect` with cleanup. Charts via the shared `ReadingsChart` (Recharts), no CDN. Theme colours `#026773` / `#024959` via CSS variables. A new page gets a link in the header nav.
8. **README** `README.md`: add the endpoint to the API table (German description).
9. **Check** with the `check` skill, then look at it with `npm run dev` / the `run` skill.

## Who does what
- The main session decides schema, API shape and what the page shows, and writes it into the issue. If anything is open, label it `needs-design`.
- The free models (through `issue-runner`) generate steps 2–8, one file or region per call, with an existing route + test as the example.
- `code-reviewer` checks the change; the `work-task` pipeline opens and merges the PR and moves the card.
