# Evidence recipe

> How to capture **evidence** in this project — screenshots of changed screens, the observed
> return of changed backend behavior, and the schema delta (`.agents/rules/evidence.md`).
> **Owned by the project.** The scaffold seeds this file where it is absent and never rewrites
> it. A section left at `_Not yet documented_` captures nothing of its kind, and the ship-note
> says `Not captured — evidence recipe not filled in`. A project with nothing of a kind — no UI,
> no database — writes `Not applicable` in that section.
> Capturing never mutates shared state and never touches a non-local environment
> (`.agents/rules/evidence.md` › Environment): document only local commands and seed or QA data.

Run every command from the repo root, in one shell: later commands reuse the variables.

## Before starting the app

Both apps run against the local development Postgres (`localhost:5432`, database `api`), which
the main checkout and every worktree share. Capturing uses that database as it finds it:

- **Never run `db:seed`, `db:migrate`, `db:restore` or `db:reset`.** The seed deletes every
  application, CV version, vacancy, reminder, test template and evaluation before it inserts its own.
- **The branch adds a migration** (a new file in `apps/api/drizzle/`): record the screens and
  calls that need it as `Not captured — needs migration <name>`.
- **The branch changes `apps/api/src/modules/security/domain/catalogo-matriz.ts`:** do not start
  the API. It writes that catalog to the database at boot. Record
  `Not captured — starting the API would change the shared permission catalog`.
- **The database is down** (`/health` below does not answer 200): record
  `Not captured — local Postgres not running`. The developer starts it with
  `pnpm --filter api db:up`.

## UI

- **Start the app:** build both apps, then serve them on free ports. The web app inlines the API
  URL at build time, so build again here even if the acceptance checks already did.

  ```sh
  port() { node -e 'const s=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})'; }
  API_PORT=$(port); WEB_PORT=$(port)
  NEXT_PUBLIC_API_URL="http://localhost:$API_PORT" \
    pnpm exec turbo run build --filter=api --filter=web --ui=stream

  (cd apps/api && exec env PORT="$API_PORT" CORS_ORIGIN="http://localhost:$WEB_PORT" \
    DATABASE_URL="postgresql://postgres:postgres@localhost:5432/api" \
    JWT_SECRET="change-me-to-a-long-random-secret" \
    ENCRYPTION_KEY="Y2hhbmdlLW1lLTMyLWJ5dGUta2V5LWZvci1kZXYtMDE=" node dist/main.js) & API_PID=$!
  (cd apps/web && exec node_modules/.bin/next start --port "$WEB_PORT") & WEB_PID=$!

  for url in "http://localhost:$API_PORT/health" "http://localhost:$WEB_PORT/signin"; do
    curl -s --retry 30 --retry-connrefused --retry-delay 1 -o /dev/null -w "%{http_code} $url\n" "$url"
  done
  ```

  The variables are passed inline because a worktree has no `.env`. `next start` warns that it
  does not work with `output: standalone`; it serves every page all the same. When the capture is
  done, sign out (below) and run `kill "$API_PID" "$WEB_PID"`.
- **Base URL:** `http://localhost:$WEB_PORT`. Screens: `/`, `/branches`, `/branches/<id>`,
  `/vacantes`, `/vacantes/<id>`, `/publicaciones`, `/publicaciones/nueva`,
  `/publicaciones/<id>/editar`, `/analytics`, `/followup`, `/profiles`, `/alertas`,
  `/notificaciones`, `/configuracion/notificaciones`, `/configuracion/datos`, `/admin/permisos`,
  `/admin/ramas`, the evaluation screens below, and the public `/signin` and `/signup`. The UI is
  in Spanish.

  | Evaluation screen | Who opens it |
  |-------------------|--------------|
  | `/plantillas`, `/plantillas/nueva`, `/plantillas/<id>` | Recruiter |
  | `/evaluaciones`, `/evaluaciones/<id>`, `/evaluaciones/<id>/resultado` | Postulante or Recruiter, a party to its branch |
  | `/evaluaciones/<id>/rendir` | Postulante, once the attempt has started |
  | `/evaluaciones/<id>/correccion` | the branch's responsible Recruiter, once it is delivered |

  Starting a test is a write: never start one to capture `/rendir`. The seed leaves none under
  way, so without one already started record `Not captured — no attempt under way`.
- **Sign in:** as the seeded demo Postulante. The web app keeps the token in `localStorage`, so
  sign in through the API and hand the token to the capture script.

  ```sh
  seed() { sed -n "s/^const $1 = \"\(.*\)\";\$/\1/p" apps/api/src/database/seed.ts; }
  TOKEN=$(curl -sS -H 'Content-Type: application/json' \
    -d "{\"email\":\"$(seed DEMO_EMAIL)\",\"password\":\"$(seed DEMO_PASSWORD)\"}" \
    "http://localhost:$API_PORT/auth/login" |
    node -pe 'JSON.parse(require("fs").readFileSync(0, "utf8")).token ?? ""')
  ```

  An empty `TOKEN` means the database was never seeded: record
  `Not captured — demo user not seeded`. The demo user is a Postulante. For the Recruiter's
  screens (`/publicaciones`, `/plantillas`, `/evaluaciones/<id>/correccion`,
  `/configuracion/datos`) sign in with `$(seed DEMO_RECRUITER_EMAIL)`
  instead, with the same password. Neither can open `/admin/permisos` or `/admin/ramas`, which
  need the Administrador. Its credentials are `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the
  developer's own `apps/api/.env`, absent from a worktree; without them, record
  `Not captured — needs the Administrador account`. Sign out at the end:
  `curl -sS -X POST -H "Authorization: Bearer $TOKEN" "http://localhost:$API_PORT/auth/logout"`.
- **Capture:** `.agents/evidence-capture.mjs <url> <png> <text>` signs in with `TOKEN`, waits up
  to 20 seconds for `<text>` to be on the page, and writes a 1280×800 PNG. It needs Node 22 or
  later and a headless Chromium: Google Chrome (the path is the macOS one), or else the newest
  headless shell in Playwright's cache.

  ```sh
  BROWSER="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  [ -x "$BROWSER" ] || BROWSER=$(find "$HOME/Library/Caches/ms-playwright" "$HOME/.cache/ms-playwright" \
    -type f -name chrome-headless-shell 2>/dev/null | sort -V | tail -1)
  mkdir -p .agents/evidence/<id>
  BROWSER="$BROWSER" TOKEN="$TOKEN" SCHEME=light node .agents/evidence-capture.mjs \
    "http://localhost:$WEB_PORT/branches" .agents/evidence/<id>/01-<kebab-description>.png "Mercado Libre"
  ```

  Choose a `<text>` that only the finished screen shows, never a menu label. It prints
  `ok <final URL>`, or `TEXT NOT FOUND <final URL>` and exits 1; a final URL other than the one
  requested means the app redirected, because the user lacks the permission or the token failed.
  Leave `TOKEN` out for `/signin` and `/signup`; set `SCHEME=dark` for the dark theme. If
  `BROWSER` is empty, record `Not captured — no headless Chromium installed`.

## Backend

- **Run the tests that cover a change:** name the spec file, so the output shows each behavior.

  ```sh
  pnpm --filter api exec vitest run -c vitest.config.ts <src/…/file.spec.ts> --reporter=verbose
  pnpm --filter web exec vitest run <path/file.test.ts> --reporter=verbose
  pnpm --filter @repo/models exec vitest run <src/…/file.test.ts> --reporter=verbose
  ```

  Do not run `test:int` or `test:e2e` for a capture: they migrate and truncate the test database
  (`localhost:5433`) that every worktree shares. If the acceptance checks already ran them, quote
  that output.
- **Invoke a behavior directly:** start the API and sign in as in **UI**, then
  `curl -sS -i -H "Authorization: Bearer $TOKEN" "http://localhost:$API_PORT/<path>"`. Call only
  `GET` routes: a write would change the shared database, so show it through its unit test. The
  route table is in `apps/api/README.md`. Never record the token.

## Database

- **Schema sources:** the Drizzle tables in `apps/api/src/database/schema/*.schema.ts`, and the
  migrations generated from them in `apps/api/drizzle/*.sql`.
- **Totals:** count them in the last Drizzle snapshot, at the fixed point and in the working tree.
  Unique constraints are counted apart from indexes, as Drizzle stores them.

  ```sh
  totals() { node -e '
    const { tables } = JSON.parse(require("fs").readFileSync(0, "utf8"));
    const all = Object.values(tables);
    const count = (key) => all.reduce((sum, table) => sum + Object.keys(table[key]).length, 0);
    console.log(`Tables ${all.length} · columns ${count("columns")} · indexes ${count("indexes")} · unique ${count("uniqueConstraints")}`)'; }
  last() { grep '_snapshot\.json$' | sort | tail -1; }
  BASE=main # the fixed point: the epic branch for an epic child
  git show "$BASE:$(git ls-tree --name-only "$BASE" apps/api/drizzle/meta/ | last)" | totals
  totals < "$(ls apps/api/drizzle/meta/* | last)"
  ```
