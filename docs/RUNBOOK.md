# Operations Runbook

Every routine and recovery procedure for running this monorepo — from a clean checkout to a running full stack, on the host or in Docker.

> **Audience:** anyone running, testing, or operating this monorepo locally or in Docker.

Where the root [`README.md`](../README.md) gives the happy-path quickstart, this runbook gives the complete, copy-pasteable operational detail. Every command is exact and **run from the repo root** unless stated otherwise.

## Contents

1. [Prerequisites](#1-prerequisites)
2. [First-time setup](#2-first-time-setup)
3. [Local development (host)](#3-local-development-host)
4. [Database lifecycle](#4-database-lifecycle)
5. [Running the full stack in Docker](#5-running-the-full-stack-in-docker)
6. [Testing](#6-testing)
7. [Quality gates](#7-quality-gates)
8. [Common tasks / recovery](#8-common-tasks--recovery)
9. [Reference](#9-reference)

---

## 1. Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node | `>=18` | Matches the root `package.json` `engines.node`. |
| pnpm | `9` | The pinned package manager (`packageManager: pnpm@9.0.0`). Enable via Corepack: `corepack enable`. |
| Docker + Docker Compose | current | Needed for Postgres (dev **and** test databases) and the full containerized stack. |

**Ports used** (make sure these are free, or change them via the `*_PORT` env vars — see [First-time setup](#2-first-time-setup)):

| Port | Service |
|------|---------|
| `:3000` | `web` (Next.js) |
| `:3001` | `api` (NestJS) |
| `:5432` | dev Postgres (database `api`) |
| `:5433` | test Postgres (database `api_test`) |

---

## 2. First-time setup

```sh
# 1. Clone and enter the repo
git clone <this-repo-url>
cd fullstack-turborepo

# 2. Enable pnpm 9 via Corepack (skip if pnpm 9 is already installed)
corepack enable

# 3. Install every workspace's dependencies
pnpm install

# 4. Create the env files (copy the committed examples)
cp .env.example .env                    # root — used by docker-compose.yml
cp apps/api/.env.example apps/api/.env  # apps/api — used when running the API on the host
```

### Environment variables

**Root [`.env`](../.env.example)** — consumed by the root [`docker-compose.yml`](../docker-compose.yml) (the full containerized stack):

| Key | Default | What it does |
|-----|---------|--------------|
| `GITHUB_TOKEN` | `""` | GitHub Personal Access Token (`repo` scope) for the GitHub MCP server used by the issue slash commands. Not needed to run the apps. |
| `POSTGRES_USER` | `postgres` | Postgres role for the compose `postgres` service. |
| `POSTGRES_PASSWORD` | `postgres` | Postgres password for the compose `postgres` service. |
| `POSTGRES_DB` | `api` | Database name created by the compose `postgres` service. |
| `POSTGRES_PORT` | `5432` | Host port the compose `postgres` service publishes. |
| `API_PORT` | `3001` | Host port the `api` container listens on and publishes. |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/api` | Connection string the API uses. In Docker, the compose file overrides the host to the internal `postgres` service. |
| `ENCRYPTION_KEY` | _(none; the example value is for development)_ | Encrypts CV files, cover letters and Feedback texts. Base64 of 32 bytes (`openssl rand -base64 32`). Compose refuses to start the `api` container without it. |
| `FOLLOWUP_WARN_DAYS`, `FOLLOWUP_CRITICAL_DAYS` | `7`, `15` | Days without activity after which an application asks for a follow-up, and after which it is critical. The first has to be the smaller one, or the `api` container does not start. |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001` | Browser-facing API base URL for `apps/web`. **Inlined into the web bundle at build time** (see the callout below). |
| `WEB_PORT` | `3000` | Host port the `web` container publishes. |

**`apps/api/.env`** — consumed when the API runs on the **host** (`pnpm --filter api dev`):

| Key | Default | What it does |
|-----|---------|--------------|
| `NODE_ENV` | `development` | Node environment. |
| `PORT` | `3001` | Port the NestJS API listens on. |
| `CORS_ORIGIN` | `http://localhost:3000` | Allowed browser origin (the web app). |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/api` | Points the API at the **dev** Postgres on `:5432`. |
| `JWT_SECRET` | `change-me-to-a-long-random-secret` | Signs the session JWT. Required, at least 16 characters. |
| `JWT_EXPIRES_IN` | `1d` | Lifetime of a session token — and of its `Sesion` row, whose expiry is the token's. |
| `ENCRYPTION_KEY` | _(none; the example value is for development)_ | Encrypts CV files, cover letters and Feedback texts (ADR-0102). Required, base64 of 32 bytes (`openssl rand -base64 32`): the API and `db:seed` do not start without it. **Losing it loses every CV, cover letter and Feedback text.** An `.env` copied before it existed needs the line from `.env.example`. |
| `SMTP_HOST`, `SMTP_PORT` | `localhost`, `1025` | Mail server for the email copies of notifications. The defaults reach the development Mailpit: start it with `pnpm --filter api mail:up` and read the emails at http://localhost:8025. |
| `SMTP_USER`, `SMTP_PASSWORD` | _(empty)_ | Credentials for a real mail server. |
| `SMTP_FROM` | `JobBranch <no-reply@jobbranch.local>` | Sender of those emails. |
| `WEB_URL` | `http://localhost:3000` | Address of the web app, for the link in each email. |
| `FOLLOWUP_WARN_DAYS`, `FOLLOWUP_CRITICAL_DAYS` | `7`, `15` | Days without activity after which an application asks for a follow-up, and after which it is critical. The daily job, the follow-up list, the dashboard and the branch cards share them. The first has to be the smaller one, or the API does not start. |
| `ADMIN_EMAIL` | _(empty)_ | Email of the first Administrador. Read only by `db:seed`; see [Seed and the permission matrix](#seed-and-the-permission-matrix). |
| `ADMIN_PASSWORD` | _(empty)_ | Password of the first Administrador. **There is no default password.** Read only by `db:seed`. |
| `ADMIN_NOMBRE_COMPLETO` | `Administrador` | Optional display name of the first Administrador. Read only by `db:seed`. |

> **`NEXT_PUBLIC_API_URL` is a build-time value.** Next.js inlines `NEXT_PUBLIC_*` variables into the client bundle when the app is **built**, not when it runs. Changing it requires a rebuild (`pnpm --filter web build`, or `pnpm docker:build` for the container). It is passed to the `web` image as the `NEXT_PUBLIC_API_URL` **build arg** in `docker-compose.yml`.

> **The test database uses a committed env file.** `apps/api/.env.test` (`NODE_ENV=test`, `DATABASE_URL=…@localhost:5433/api_test`) is **committed** — it holds no secrets, only a fixed local test-DB URL. Do not copy or edit it during setup; the DB test scripts read it directly.

---

## 3. Local development (host)

The recommended dev loop runs the apps on the host and Postgres in Docker.

```sh
# 1. Start the dev database (app-scoped postgres container on :5432)
pnpm --filter api db:up

# 2. Apply the committed Drizzle migrations to it
pnpm --filter api db:migrate

# 3a. Start EVERY app in watch mode (Turborepo fans out; web :3000, api :3001)
pnpm dev
```

Or run a single app scoped with a Turborepo filter:

```sh
# 3b. Start just the API (Nest watch mode, :3001)
pnpm --filter api dev

# 3c. Start just the web app (Next.js dev server, :3000)
pnpm --filter web dev
```

The web app on **`:3000`** calls the API on **`:3001`** (via `NEXT_PUBLIC_API_URL`). Both must be running for the frontend's data layer to work. `pnpm api <script>` / `pnpm web <script>` are shortcuts for `pnpm --filter api <script>` / `pnpm --filter web <script>`.

---

## 4. Database lifecycle

There are **two independent Postgres databases**, both defined in [`apps/api/docker-compose.yml`](../apps/api/docker-compose.yml) and driven by the `apps/api` `db:*` scripts. They **never share data**:

| Database | Port | DB name | Volume | Used by |
|----------|------|---------|--------|---------|
| dev | `:5432` | `api` | `api-postgres-data` | `pnpm --filter api dev` (host) |
| test | `:5433` | `api_test` | `api-postgres-test-data` | the api integration/e2e test tiers |

### Dev database

```sh
pnpm --filter api db:up      # start the dev postgres container (:5432)
pnpm --filter api db:logs    # follow its logs
pnpm --filter api db:down    # stop it (keeps the volume / data)
pnpm --filter api db:reset   # stop AND wipe volumes (destructive — see note)
```

> **`db:reset` is destructive.** It runs `docker compose down -v` in `apps/api`, which removes the app-scoped Postgres **volumes** — you lose all dev data (and, since both services share the compose file, the test DB's data too). After a reset, re-run `db:up` → `db:migrate` to rebuild from scratch.

### Migrations

```sh
pnpm --filter api db:generate   # generate a new migration from schema changes (drizzle-kit)
pnpm --filter api db:migrate    # apply pending migrations to the dev DB (:5432/api)
pnpm --filter api db:studio     # open Drizzle Studio against the dev DB
```

Edit the Drizzle schema under `apps/api/src/database/schema/`, run `db:generate` to emit a new SQL migration into `apps/api/drizzle/`, then `db:migrate` to apply it.

The committed migrations already include `apps/api/drizzle/0002_goofy_strong_guy.sql`, which added the `personas` table (the `Persona`/`Recruiter`/`Postulante` actor hierarchy, `usuario_id` unique FK to the account table) and `cv_versions.snapshot_vacante_id` (nullable FK → `vacantes`) — `db:migrate` applies it like any other pending migration, nothing extra to run.

The security module added three more, all applied by `db:migrate` in order with nothing extra to run:

| Migration | What it does |
|-----------|--------------|
| `0003_usuario_identity` | Renames `users` to `usuarios` and `display_name` to `nombre_completo`; backfills a `personas` row for every account that lacks one from its old `role`; then drops `usuarios.role` (the role is now the Persona's `tipo`). |
| `0004_permission_matrix` | Creates `componentes`, `formularios`, `modulos` and `persona_componentes` — the persisted permission matrix. The tables start empty: the matrix is filled by the boot sync (below). |
| `0005_sesiones` | Creates `sesiones`, one row per login, holding the SHA-256 of the session token and its expiry. |

Publications and notifications added two:

| Migration | What it does |
|-----------|--------------|
| `0008_publicaciones_y_notificaciones` | Gives `vacantes` its publishing recruiter, state and dates, adds `hitos.autor_id`, and creates `suscripciones`, `suscripcion_coincidencias`, `notificaciones` and `preferencias_notificacion`. Existing vacancies stay as external ones. |
| `0009_otorgar_publicaciones_y_notificaciones` | Runs once: grants the new permission groups and default preferences to the accounts that already exist. They see the new sections from their next login. |

Iteration 1 added seven:

| Migration | What it does |
|-----------|--------------|
| `0010_hito_audit` | Gives each Hito its `tipo` and the server time it was recorded, and turns the old `Archivado` status into the `archived` mark. |
| `0011_hito_drop_note` | Drops `hitos.note`, replaced by `observaciones`. |
| `0012_recruiter_linkedin` | Adds `personas.linkedin`. |
| `0013_otorgar_contacto_y_ramas` | Runs once: grants "Datos de contacto" to the existing Recruiters and "Administración de ramas" to the existing Administradores. |
| `0014_cv_documents` | Adds the name and type of a CV file and the cover letter. |
| `0015_feedback_fields` | Adds the strengths, weaknesses and verdict of a Feedback, and allows one Feedback per Hito. |
| `0016_feedback_drop_comentarios` | Drops `feedback.comentarios`. |

Technical evaluations (iteration 2) added eight; the rows from `0025` on came after. Upgrading applies them with `db:migrate`; nothing is rebuilt and no new variable is needed:

| Migration | What it does |
|-----------|--------------|
| `0017_plantillas_test` | Creates the test bank: `plantillas_test`, `preguntas` and `opciones_respuesta`. |
| `0018_otorgar_evaluaciones` | Runs once: grants "Evaluaciones técnicas" to the existing Recruiters. |
| `0019_evaluaciones_tecnicas` | Creates `evaluaciones_tecnicas`. |
| `0020_recordatorio_de_evaluacion` | Lets a `recordatorios` row name the evaluation whose deadline it reminds. |
| `0021_respuestas_candidato` | Creates `respuestas_candidato`. |
| `0022_otorgar_rendicion` | Runs once: grants "Rendición de evaluaciones" to the existing Postulantes. |
| `0023_correcciones_manuales` | Creates `correcciones_manuales`. |
| `0024_resultados_tecnologia` | Creates `resultados_tecnologia`. |
| `0025_descripciones_en_espanol` | Puts the default descriptions of the permission groups in Spanish; the ones an Administrador changed stay. |
| `0026_branch_chat_audit` | Creates `branch_audit` and `chat_audit`, the audit trails of branches and chat. |
| `0027_otorgar_auditoria` | Gives the existing Administradores the "Auditoría" group. |
| `0028_session_audit` | Creates `session_audit`: logins, logouts and failed attempts. |
| `0029_otorgar_reportes_auditoria` | Runs once: grants "Reportes de auditoría" to the existing Administradores. |

The existing accounts see what `0018` and `0022` grant from their next login.

After the first deploy of the security module **every user signs in again**: a token issued before `0005` names no `Sesion`, and `JwtAuthGuard` rejects it.

### Upgrading a database from before iteration 1

A dev database that was in use before iteration 1 is not converted: it is rebuilt.

> **This erases all local data, the test database's included**: `db:reset` removes the volumes of both Postgres services. It is needed because the CVs and Feedback stored before are not encrypted, and the API, which now expects them to be, cannot open them.

1. Add `ENCRYPTION_KEY` to `apps/api/.env`: copy the line from [`apps/api/.env.example`](../apps/api/.env.example), or generate a key of your own with `openssl rand -base64 32`.
2. Rebuild and reseed the database:

```sh
pnpm --filter api db:reset     # wipe the volumes (destructive)
pnpm --filter api db:up        # start a fresh dev container
pnpm --filter api db:migrate   # create the schema
pnpm --filter api db:seed      # permission matrix and demo data
```

For the [Docker stack](#5-running-the-full-stack-in-docker), add `ENCRYPTION_KEY` to the root `.env` and wipe its volume with `pnpm docker:reset`. A backup taken before iteration 1 holds its CVs and Feedback in clear too, so restoring it does not bring them back.

### Seed and the permission matrix

```sh
pnpm --filter api db:seed    # from the repo root; reads apps/api/.env
```

The seed syncs the permission matrix, creates four demo accounts with their sample data, four test templates with four evaluations on the published branches, and — only when asked — the first Administrador. Each account is named by its constant in [`apps/api/src/database/seed.ts`](../apps/api/src/database/seed.ts), and all four sign in with the password in `DEMO_PASSWORD`:

| Constant | Role | What it is for |
|----------|------|----------------|
| `DEMO_EMAIL` | Postulante | CV versions, external and published branches, an alert, Feedback, reminders and evaluations: one to take, one approved, one waiting for correction and one expired. |
| `DEMO_RECRUITER_EMAIL` | Recruiter | A vacancy in each state, the branches assigned to them, a LinkedIn on their contact, and the evaluations of those branches: one of them to correct. |
| `DEMO_SECOND_RECRUITER_EMAIL` | Recruiter | No vacancy: the target of a reassignment. |
| `DEMO_CANDIDATE_EMAIL` | Postulante | A CV version as Output Profile, to try "Agregar candidato". |

The templates are "Fundamentos de React" (an archived 1.0 and the active 1.1), "API con Node.js y PostgreSQL" (active) and "Contenedores con Docker" (a draft that cannot be published until it has a correct option). The deadlines are counted from the moment of the seed, so the evaluation waiting to be taken expires three days later.

- **First Administrador.** It is created only when **both** `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set in `apps/api/.env`; `ADMIN_NOMBRE_COMPLETO` is optional. There is **no default password**, and no other path creates an Administrador — registration only offers `postulante` and `recruiter`. If a Usuario with `ADMIN_EMAIL` already exists the seed skips it: it does not promote that account or reset its password, so pick an unused email.
- **The seed is destructive to job-search data.** Before re-inserting the demo data it empties `notificaciones`, `suscripciones`, `suscripcion_coincidencias`, the chat (`mensajes`, `conversaciones`), `feedback`, `recordatorios`, `hitos`, `applications`, `vacantes`, `cv_versions` and `empresas`, together with the evaluations (`resultados_tecnologia`, `correcciones_manuales`, `respuestas_candidato`, `evaluaciones_tecnicas`) and the whole test bank (`plantillas_test`, `preguntas`, `opciones_respuesta`) — for **every** user. Do not run it against a database holding data you want to keep. It leaves `usuarios`, `personas`, `sesiones` and the matrix alone.
- **The matrix syncs at boot, too.** `SecurityModule` runs the same sync every time the API starts, so a fresh database needs no manual step beyond `db:migrate` (`0004` must be applied first). The sync is idempotent: it upserts the `modulos` and `formularios` catalog by fixed id, seeds each role's default groups when missing, refreshes the name and `Formulario` of every `Accion`, and hands any Persona found with no roots its role's defaults. It **never rewrites a group an Administrador edited** and never moves an `Accion` to a different group, so matrix edits survive restarts.
- **An Administrador created before the backup permissions existed** does not hold them, because the sync hands default roots only to a Persona with none. Assign the "Administración de respaldos" group from the matrix screen, then sign in again.
- **Restart the API after restoring a backup.** A restore replaces the matrix with the one in the file; a backup older than a permission lacks it until the next boot sync.
- **A backup also restores who holds what.** After restoring one made before publications and notifications, the accounts in it lack those groups: migration `0009` does not run again. Assign "Publicaciones", "Consulta de vacantes" and "Notificaciones" to each Recruiter, and "Consulta de vacantes", "Postulación", "Alertas" and "Notificaciones" to each Postulante, from the matrix screen. Likewise for `0013`: assign "Datos de contacto" to each Recruiter and "Administración de ramas" to each Administrador.
- **A restore replaces the content of every table, or changes none.** If it fails, the API answers with a fixed message and its log gives the PostgreSQL error code, table and column — never a row value.
- **A backup contains password hashes.** Keep a custom `BACKUP_DIR` in a folder named `backups`, which git ignores, or outside the repository.
- **A backup is readable only with the key that wrote it.** It copies the encrypted CV files, cover letters and Feedback texts as they are, so restoring it into an API with another `ENCRYPTION_KEY` leaves them unreadable. Keep the key, and keep it apart from the backups.
- **Chat attachments sent before they were kept per Application show as `Adjunto no disponible`.** Nothing proves whose they are, so the API does not serve them. The ones outside git stay on disk, in `apps/api/uploads/chat/`.

### Test database

The integration/e2e test tiers run against the **dedicated** `postgres-test` service on `:5433` (database `api_test`), using `apps/api/.env.test` — never the dev DB.

```sh
pnpm --filter api db:test:up       # start the test postgres container (:5433)
pnpm --filter api db:test:migrate  # apply migrations to it (via .env.test)
pnpm --filter api db:test:down     # stop the test container
pnpm --filter api db:studio:test   # open Drizzle Studio against the test DB (via .env.test)
```

> You don't normally need `db:test:migrate` by hand — each DB test tier's Vitest `globalSetup` migrates the test DB automatically on every run. The standalone script exists for ad-hoc inspection (e.g. pointing `db:studio:test` at a fresh test DB). See [`apps/api/.agents/rules/testing-strategy.md`](../apps/api/.agents/rules/testing-strategy.md).

---

## 5. Running the full stack in Docker

The root [`docker-compose.yml`](../docker-compose.yml) builds and runs the **whole stack together** — `postgres` + `api` (`:3001`) + `web` (`:3000`) + `mailpit` (its inbox on `:8025`) — with the named volume `postgres-data`. Env comes from the **root [`.env`](../.env.example)**.

```sh
# Build the images AND start the stack detached (one step)
pnpm docker:init

# — or, in two steps —
pnpm docker:build   # build the api/web images
pnpm docker:up      # start the stack from existing images (detached)

pnpm docker:logs    # follow every service's logs
pnpm docker:down    # stop the stack (keeps the postgres-data volume)
pnpm docker:reset   # stop AND wipe volumes (docker compose down -v — destructive)
```

Notes:

- The `api` container connects to the internal `postgres` service (compose overrides `DATABASE_URL`'s host to `postgres:5432`), not your host's `:5432`.
- The `web` image is built with the `NEXT_PUBLIC_API_URL` **build arg** (default `http://localhost:3001`) — change it in the root `.env` and rebuild (`pnpm docker:build` / `pnpm docker:init`) for it to take effect.
- `docker compose ps` shows the running services and their published ports.

---

## 6. Testing

Each project owns its own Vitest setup — there is **no single repo-wide runner**. Only the DB-free tiers are safe in headless / CI / parallel-runner flows.

| Project | Command | Tier(s) | Needs a DB? | Headless-safe? |
|---------|---------|---------|-------------|----------------|
| [`@repo/models`](../packages/models) | `pnpm --filter @repo/models test` | single node tier | No | ✅ Yes |
| [`apps/web`](../apps/web) | `pnpm --filter web test` | unit + component (jsdom) | No | ✅ Yes |
| [`apps/api`](../apps/api) | `pnpm --filter api test` | unit only | No | ✅ Yes |
| [`apps/api`](../apps/api) | `pnpm --filter api test:db` | integration + e2e | **Yes (test DB)** | ❌ No |

> **Headless-safety callout.** Only the DB-free tiers — `@repo/models`, all of `apps/web`, and `apps/api`'s **unit** tier (`pnpm --filter api test`) — are safe to run in headless / CI / parallel-runner agent flows. The `apps/api` DB tiers (`test:int`, `test:e2e`, `test:db`) require the `postgres-test` container up **and** migrated first; never add them to a headless flow. See [`apps/api/.agents/rules/testing-strategy.md`](../apps/api/.agents/rules/testing-strategy.md) and [`.agents/rules/parallel-orchestration.md`](../.agents/rules/parallel-orchestration.md).

### `@repo/models` (single node tier, no DB)

```sh
pnpm --filter @repo/models test
```

Zod schema shape/parsing tests. No DOM, no DB, no network — safe anywhere.

### `apps/web` (unit + component, jsdom, no DB)

```sh
pnpm --filter web test
```

Both tiers (unit `*.test.ts`, component `*.test.tsx`) run in the same jsdom config. No database, no real browser — safe anywhere.

### `apps/api` (unit is DB-free; the DB tiers need the test DB)

```sh
# Unit tier — fast, no DB, headless-safe:
pnpm --filter api test

# DB tiers — REQUIRE the test database up and migrated first:
pnpm --filter api db:test:up        # 1. start postgres-test (:5433)
pnpm --filter api db:test:migrate   # 2. apply migrations to it
pnpm --filter api test:db           # 3. run integration + e2e (test:int then test:e2e)
pnpm --filter api db:test:down      # 4. stop the test DB when done

# Or run a single DB tier once the test DB is up and migrated:
pnpm --filter api test:int          # adapter integration (*.int.spec.ts)
pnpm --filter api test:e2e          # e2e over HTTP (*.e2e-spec.ts)
```

### Run everything

```sh
pnpm test   # Turborepo fans the `test` task out across all workspaces
```

`pnpm test` runs each workspace's default `test` task — that is, the **DB-free** tiers only (`@repo/models`, `apps/web`, and `apps/api`'s unit tier). The `apps/api` DB tiers (`test:int`/`test:e2e`) are **not** part of the default `test` task and must be run explicitly with the test DB up (see above).

---

## 7. Quality gates

Run these from the repo root before pushing:

```sh
pnpm lint           # Biome lint across every workspace (turbo run lint)
pnpm format         # Biome formatter — writes fixes across the repo (linter off)
pnpm format:check   # read-only formatting check (CI-safe mirror of format)
pnpm check-types    # type-check every workspace
pnpm build          # production build of every app and package
```

Notes:

- `pnpm format` / `pnpm format:check` run Biome's formatter (+ import organization) over the **whole repo** from a single root [`biome.json`](../biome.json); there is no per-package format config.
- `pnpm check-types` runs `turbo run check-types`, which **builds the shared packages first** (`@repo/models`, the config packages) and runs `next typegen` for `apps/web` before `tsc --noEmit` — so type errors can originate from Next's generated route types, not only handwritten code.
- `pnpm build` builds shared packages before the apps that consume them (Turborepo `^build` dependency).

---

## 8. Common tasks / recovery

### Port already in use

A start command fails with `EADDRINUSE` or a compose port-bind error. Either free the port or change it:

```sh
lsof -i :3000        # find what holds a port (swap 3000 for 3001 / 5432 / 5433)
kill <pid>           # stop it
```

Or change the port via env: set `WEB_PORT` / `API_PORT` / `POSTGRES_PORT` in the root `.env` (Docker), or `PORT` in `apps/api/.env` (host API).

### Database connection refused

The API can't reach Postgres (`ECONNREFUSED …:5432`). The dev DB container probably isn't running:

```sh
pnpm --filter api db:up                       # (re)start the dev postgres container
cd apps/api && docker compose ps && cd -      # confirm `postgres` is up and healthy
```

For the Docker stack, check `docker compose ps` from the repo root and `pnpm docker:logs`.

### Migrations out of sync

Schema and database disagree (a query fails on a missing column, or `db:migrate` reports pending migrations):

```sh
pnpm --filter api db:migrate    # apply any pending migrations to the dev DB
```

If the dev DB is corrupt or you want a clean slate (**destructive — wipes all dev data**):

```sh
pnpm --filter api db:reset      # stop + wipe the volumes
pnpm --filter api db:up         # start a fresh container
pnpm --filter api db:migrate    # rebuild the schema from scratch
```

### Integration / e2e tests failing on the DB

`test:int` / `test:e2e` / `test:db` fail with connection or missing-table errors — the `postgres-test` container isn't up or isn't migrated:

```sh
pnpm --filter api db:test:up        # start postgres-test (:5433)
pnpm --filter api db:test:migrate   # migrate it
pnpm --filter api test:db           # retry
```

### Signed out after an API restart

Every request returns `401` right after the API restarted, and the web app drops back to the sign-in page. This is expected, not a fault: **every API restart ends every `Sesion`**, including each `nest start --watch` reload under `pnpm dev`. The `ContextoSeguridad` that a `Sesion` initialized when it started lives in the API process's memory; after a restart the first request finds a `Sesion` with no context, closes it, and answers `401` rather than re-resolve the permissions mid-session. Users just sign in again.

The design assumes **one API instance**. Behind a load balancer with several, a request that landed on an instance that did not start the `Sesion` would sign the user out.

### Permission changes do not show up until the next login

An Administrador edits a group or a Persona's roots, but the affected user still sees the old menu or gets `403`. Permissions are resolved **once, when a `Sesion` starts**, and the change touches no live `Sesion`: the user signs out and in again (or waits for the token to expire).

### Notifications arrive in the app but not by email

Email is off until the user turns it on for that type, in Configuración. If it is on, check that the mail server answers (`pnpm --filter api mail:up` in development). A failed email is retried in the background and never affects the notification in the app.

### No Administrador exists

Registration cannot create one. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `apps/api/.env`, then run `pnpm --filter api db:seed` — read the destructive-seed note in [Seed and the permission matrix](#seed-and-the-permission-matrix) first. If that email is already a Usuario the seed skips it, so use a different one.

### Stale Turborepo cache

A task returns a stale result or a cache seems wrong. Force a fresh run and inspect the cache:

```sh
pnpm build --force        # bypass the cache for this run (passes `--force` to turbo)
turbo run build --force   # equivalent, invoking turbo directly
```

Turborepo caches task outputs by input hash; `--force` re-runs ignoring the cache. `dev` is uncached and persistent, so it is never served from cache.

### Docker rebuild after dependency changes

After changing dependencies or a `Dockerfile`, rebuild the images (the running containers use the **built** image, not your working tree):

```sh
pnpm docker:build   # rebuild images from the current source
pnpm docker:init    # rebuild AND restart the stack in one step
```

Remember `NEXT_PUBLIC_API_URL` is baked into the `web` image at build time — a rebuild is required for a changed value to reach the browser bundle.

---

## 9. Reference

### Root scripts (`package.json`)

| Script | What it runs | Purpose |
|--------|--------------|---------|
| `pnpm dev` | `turbo run dev` | Start all apps in watch mode (web `:3000`, api `:3001`). |
| `pnpm build` | `turbo run build` | Production build of every app/package. |
| `pnpm lint` | `turbo run lint` | Biome lint across all workspaces. |
| `pnpm format` | `biome check --write --linter-enabled=false .` | Format the repo (writes fixes). |
| `pnpm format:check` | `biome check --linter-enabled=false .` | Read-only formatting check. |
| `pnpm check-types` | `turbo run check-types` | Type-check all workspaces. |
| `pnpm test` | `turbo run test` | Run each workspace's DB-free test task. |
| `pnpm docker:build` | `docker compose build` | Build the full-stack images. |
| `pnpm docker:up` | `docker compose up -d` | Start the full stack (detached). |
| `pnpm docker:init` | `docker compose up --build -d` | Build + start the full stack (detached). |
| `pnpm docker:down` | `docker compose down` | Stop the full stack. |
| `pnpm docker:logs` | `docker compose logs -f` | Follow the full stack's logs. |
| `pnpm docker:reset` | `docker compose down -v` | Stop + wipe volumes. |
| `pnpm api <script>` | `pnpm --filter api <script>` | Shortcut into `apps/api`. |
| `pnpm web <script>` | `pnpm --filter web <script>` | Shortcut into `apps/web`. |

### `apps/api` scripts (`apps/api/package.json`)

| Script | What it runs | Purpose |
|--------|--------------|---------|
| `db:up` | `docker compose up -d postgres` | Start the dev DB (`:5432/api`). |
| `db:down` | `docker compose down postgres` | Stop the dev DB (keeps data). |
| `db:logs` | `docker compose logs -f postgres` | Follow the dev DB logs. |
| `db:reset` | `docker compose down -v` | Stop + wipe the app-scoped DB volumes (destructive). |
| `db:generate` | `drizzle-kit generate` | Generate a migration from schema changes. |
| `db:migrate` | `drizzle-kit migrate` | Apply migrations to the dev DB. |
| `db:studio` | `drizzle-kit studio` | Drizzle Studio against the dev DB. |
| `db:seed` | `tsx src/database/seed.ts` | Sync the permission matrix, seed the demo data and (with `ADMIN_EMAIL`/`ADMIN_PASSWORD`) the first Administrador. Destructive to job-search data. |
| `db:test:up` | `docker compose up -d postgres-test` | Start the test DB (`:5433/api_test`). |
| `db:test:down` | `docker compose stop postgres-test` | Stop the test DB. |
| `db:test:migrate` | `dotenv -e .env.test -- drizzle-kit migrate` | Migrate the test DB (via `.env.test`). |
| `db:studio:test` | `dotenv -e .env.test -- drizzle-kit studio` | Drizzle Studio against the test DB. |
| `dev` | `nest start --watch` | Run the API on the host (`:3001`). |
| `build` | `nest build` | Build the API. |
| `test` | `vitest run -c vitest.config.ts` | Unit tier (no DB, headless-safe). |
| `test:int` | `vitest run -c vitest.integration.config.ts` | Adapter integration tier (needs test DB). |
| `test:e2e` | `vitest run -c vitest.e2e.config.ts` | E2E tier over HTTP (needs test DB). |
| `test:db` | `pnpm test:int && pnpm test:e2e` | Both DB tiers in sequence (needs test DB). |

### Related docs

- [`README.md`](../README.md) — repo overview, tech stack, and happy-path quickstart.
- Per-project docs: [`apps/web`](../apps/web) · [`apps/api`](../apps/api) · [`packages/models`](../packages/models) · [`packages/typescript-config`](../packages/typescript-config) · [`packages/vitest-config`](../packages/vitest-config).
- [`docs/README-STYLE.md`](./README-STYLE.md) — the shared README house style.
- [`AGENTS.md`](../AGENTS.md) — canonical workspace description, commands, and verification quirks.
- Testing rules: [`apps/api`](../apps/api/.agents/rules/testing-strategy.md) · [`apps/web`](../apps/web/.agents/rules/testing-strategy.md) · [`packages/models`](../packages/models/.agents/rules/testing-strategy.md).
- App architecture rules: [`apps/api` use-case architecture](../apps/api/.agents/rules/use-case-based-architecture.md) · [`apps/web` Next.js data layer](../apps/web/.agents/rules/nextjs-api-workflow.md).
- Per-project agent config: [`apps/api/AGENTS.md`](../apps/api/AGENTS.md) · [`apps/web/AGENTS.md`](../apps/web/AGENTS.md) · [`packages/models/AGENTS.md`](../packages/models/AGENTS.md).
- Compose files: root [`docker-compose.yml`](../docker-compose.yml) (full stack) · [`apps/api/docker-compose.yml`](../apps/api/docker-compose.yml) (dev + test Postgres).
