# apps/api

NestJS 11 REST API — use-case/hexagonal architecture, Postgres via Drizzle, request/response contracts shared from `@repo/models` (Zod).

## Overview

`api` is the backend of the [monorepo](../../README.md): a NestJS 11 REST API that runs on `:3001` in development. It validates every request against the shared Zod schemas from [`@repo/models`](../../packages/models) via a `ZodValidationPipe`, persists domain entities to Postgres through [Drizzle ORM](https://orm.drizzle.team), and emits in-process domain events (`@nestjs/event-emitter`) after persistence. It consumes `@repo/models` for its domain contracts and never depends on `apps/web` — the web app reaches it only over HTTP.

Current surface: the job-search resources (`branches`, `cv-versions`, `analytics`, `followup`, `chat`), vacancies and notifications (`publicaciones`, `notificaciones`), technical evaluations (`evaluaciones`), database backups (`backup`), identity and access (`auth`, `users`, `persona`, `security`) and a `health` liveness probe (`GET /health`, which pings the database). Every endpoint except register, login and health needs a live `Sesion` and carries its own `Accion` — see [Modules](#modules) and [Endpoints and their Acciones](#endpoints-and-their-acciones).

## Tech stack

| Area | Tools |
|------|-------|
| Framework | [NestJS](https://nestjs.com) `11` (`@nestjs/common`/`core`/`platform-express`) |
| Language | TypeScript `5.9` — `NodeNext` resolution, **CommonJS** output (no `"type": "module"`) |
| Persistence | [Drizzle ORM](https://orm.drizzle.team) `0.45` + Postgres `17` (`pg`), migrations via `drizzle-kit` |
| Validation | [Zod](https://zod.dev) `4` + [`@repo/models`](../../packages/models) (shared schemas ⇒ one source of truth for shape) |
| Events | `@nestjs/event-emitter` `3` (in-process domain events) |
| Config | `@nestjs/config` (validated env, see `src/config/env.validation.ts`) |
| Testing | [Vitest](https://vitest.dev) `4` + [`supertest`](https://github.com/ladjs/supertest) (3-tier split; see [Testing](#testing)) |
| Lint | [Biome](https://biomejs.dev) (single root config) |

## Architecture

The app is organized around **use cases** (one business action per class), not resources or MVC layers. HTTP, business logic, and persistence are kept in separate folders so each can change independently:

```
presentation/            application/use-cases/       domain/                  infrastructure/
Controller             → Use case (one execute()    → Repository port        ⇠ Drizzle repository
+ ZodValidationPipe      per action)                   (interface + DI token)   (implements the port)
```

Data flows one way — `presentation → application → domain (port)` — and `infrastructure` is plugged into the port from the outside via Nest's DI container (`{ provide: LISTA_USUARIOS, useClass: DrizzleListaUsuarios }`). A use case never imports from `infrastructure/` or `presentation/`, and only the infrastructure layer touches Drizzle/SQL.

Two cross-cutting rules are **mandatory**:

- **Logging** — every use case injects the shared `AppLogger` (`shared/logger/`, a transient-scoped `ConsoleLogger` subclass) and sets its context to the class name; no `console.*`.
- **Events** — an action with observers emits a **typed domain event** after persistence instead of calling the side-effect inline. `user.created` is the reference: `RegisterUseCase` emits `USER_CREATED_EVENT` after `ListaUsuarios.agregarUsuario` persists the `Usuario`, and `UserCreatedListener` (`@OnEvent`) reacts.

This is a summary — see [`.agents/rules/use-case-based-architecture.md`](.agents/rules/use-case-based-architecture.md) for the full rule (naming conventions, responsibilities table, validation/DTO policy, and when to add a use case).

## Project structure

| Path | Purpose |
|------|---------|
| `src/modules/<feature>/presentation/` | Controllers — HTTP boundary + `ZodValidationPipe`; no business logic |
| `src/modules/<feature>/application/use-cases/` | One `*UseCase` class per business action (single `execute()`) |
| `src/modules/<feature>/application/listeners/` | `@OnEvent` domain-event handlers |
| `src/modules/<feature>/domain/` | Repository **port** (interface + DI token) and `domain/events/` |
| `src/modules/<feature>/infrastructure/` | Drizzle repository implementations (the only SQL-aware layer) |
| `src/database/` | `database.module.ts`, `database.constants.ts` (`DRIZZLE` token), and `schema/` (Drizzle tables) |
| `src/common/pipes/` | `zod-validation.pipe.ts` — `PipeTransform` running `schema.safeParse` |
| `src/common/guards/`, `src/common/decorators/` | `PermissionsGuard`, `@RequiereAccion('<codigo>')`, `@ContextoActual()`, and the endpoint-permissions audit spec |
| `src/shared/auth/` | `JwtService`, `JwtAuthGuard` (verifies the JWT **and** that it names a live `Sesion`), `hashToken` (SHA-256) |
| `src/config/` | `env.validation.ts` — validated environment contract |
| `src/shared/logger/` | `AppLogger` + `@Global()` `LoggerModule` (the mandatory logger) |
| `src/app.module.ts` | Root module — wires `ConfigModule`, `EventEmitterModule`, `LoggerModule`, `DatabaseModule`, feature modules |
| `src/main.ts` | Bootstrap — creates the app, enables CORS, listens on `PORT` |

`modules/users/` is the **reference feature** (all four layers + event + listener); `modules/health/` is the **minimal module** (controller only — no `domain/`/`infrastructure/`). `modules/persona/` follows the same four-layer shape for the actor hierarchy (`domain/persona.ts`'s `Persona`/`Recruiter`/`Postulante`/`Administrador`, `CreatePersonaUseCase`, `DrizzlePersonaRepository`).

### Modules

| Module | Responsibility |
|--------|----------------|
| `users` | The `Usuario` entity (`autenticar`, `incrementarIntentos`, `obtenerRol`) and the `ListaUsuarios` catalog port (`agregarUsuario`, `buscarPorEmail`, …); `GET /users` and `GET /users/:id`, for the Administrador only. `POST /users` no longer exists — an account is created by registering. Owns the `user.created` event and its listener |
| `persona` | The `Persona` hierarchy (`Recruiter`, `Postulante`, `Administrador`); `CreatePersonaUseCase` creates a Persona **holding its role's root groups, in one transaction** — never without roots. Only the seed creates an Administrador. `GET /postulantes` lists, for a Recruiter, the Postulantes with an Output Profile; `GET /recruiters` lists the Recruiters for the Administrador, and `GET`/`PATCH /personas/me` let a Recruiter show a LinkedIn |
| `auth` | Register, login, logout and `GET /auth/me`. Owns the `Sesion` entity and its repository, and `ContextosSesionStore`, the in-memory `ContextoSeguridad` of each live `Sesion`. `IniciarSesionUseCase` starts a `Sesion`, `ValidarSesionUseCase` checks it on every request, `CerrarSesionUseCase` ends it |
| `security` | The permission matrix: the Composite (`ComponentePermiso`, `GrupoPermisos`, `Accion`), `Modulo` and `Formulario` (outside the tree), one `MatrizPermisosFactory` per role, the seed catalog (`domain/catalogo-matriz.ts`), `SincronizarMatrizUseCase` (run at boot and by the seed), `GET /security/matrix` and the Administrador's matrix-management endpoints |
| `branches`, `cv-versions`, `analytics`, `followup` | The job-search resources; each handler declares its `Accion` |
| `publicaciones` | A Recruiter's vacancies and their life cycle, and a Postulante's alerts (`Vacante`, `Suscripcion`). Owns `vacante.publicada`; a job at 00:05 records the expired vacancies |
| `evaluaciones` | The bank of test templates that every Recruiter shares (`PlantillaTest`, `Pregunta`; port `CatalogoPlantillas`): create, publish, derive a new version, archive, and discard a draft. A branch's responsible Recruiter assigns an active one with a deadline (`EvaluacionTecnica`, State pattern; port `RepositorioEvaluaciones`), which emits `evaluacion.asignada`; closing the branch (`branch.archived`, or a `hito.created` in `Oferta` or `Rechazado`) cancels the unfinished ones. A job every minute expires those not started by their deadline, cancels any a lost event left on a closed branch and emits the 24-hour reminder (`evaluacion.por-vencer`); an expiry, found by the job or on opening the evaluation, emits `evaluacion.vencida`. The Postulante starts the one attempt, saves each answer as it is entered and delivers it against the server's clock; an attempt whose time or deadline passed is delivered with what was answered, by the job or by the next request. Delivery corrects the multiple choice and, with no answered code item left, issues the verdict (`evaluacion.corregida`); otherwise it waits for the Recruiter (`evaluacion.por-corregir`). The branch's responsible Recruiter, read each time, scores each answered code item against its rubric (`CorreccionManual`), can change a score until the verdict, and then issues it (`evaluacion.corregida`), which nothing changes afterwards. A verdict stores the result by technology once (`ResultadoTecnologia`, port `RepositorioResultados`), and the same job stores what a lost event left out; both parties read it at any time after the verdict |
| `notificaciones` | The notification center and its preferences. Listeners turn domain events into stored `Notificacion`es; `ServicioNotificaciones` delivers them in-app (Socket.IO, unread count only) and by email (SMTP). A job runs every minute to retry what is still pending |
| `chat` | The messages between the Postulante and the Recruiter of a branch |
| `backup` | Database backups: list, create, verify and restore, for the Administrador only, plus a daily automatic one |
| `health` | `GET /health` liveness probe (pings the database); public |

### Endpoints and their Acciones

Every endpoint except register, login and health is guarded by `JwtAuthGuard` then `PermissionsGuard` and declares exactly one `Accion` with `@RequiereAccion('<codigo>')`; `endpoint-permissions.audit.spec.ts` fails if a handler is missing one. The catalog is `src/modules/security/domain/catalogo-matriz.ts` (97 Acciones, each traced to its use cases; the spec has none for chat and backups). A request needs a live `Sesion`, then the `Accion` in the caller's permission tree.

**Public** (no `Sesion`, no `Accion`): `POST /auth/register`, `POST /auth/login`, `GET /health`.

| Endpoint | `codigoAccion` | Use case | Held by |
|----------|----------------|----------|---------|
| `GET /auth/me` | `auth.me` | CU-14 | every role |
| `POST /auth/logout` | `auth.logout` | CU-14 | every role |
| `GET /security/matrix` | `security.viewMatrix` | CU-15 | every role |
| `GET /branches` | `branch.list` | CU-06 | postulante, recruiter |
| `GET /branches/:id` | `branch.view` | CU-06 | postulante, recruiter |
| `POST /branches` | `branch.create` | CU-02, CU-12 | postulante, recruiter |
| `POST /branches/:id/clone` | `branch.clone` | CU-07 | postulante¹, recruiter¹ |
| `POST /branches/:id/archive` | `branch.archive` | CU-09 | postulante¹, recruiter¹ |
| `POST /branches/:id/hitos` | `branch.addHito` | CU-08 | postulante¹, recruiter¹ |
| `POST /branches/:id/hitos/:hitoId/feedback` | `branch.addFeedback` | CU-08 | postulante¹, recruiter¹ |
| `GET /branches/:id/hitos/:hitoId/feedback` | `branch.viewFeedback` | CU-08 | postulante¹, recruiter¹ |
| `GET /branches/:id/cv` | `branch.viewCv` | CU-16 | recruiter⁴ |
| `GET /admin/branches` | `branch.listAll` | CU-09, CU-12 | administrador³ |
| `POST /admin/branches/:id/reassign` | `branch.reassign` | CU-12 | administrador³ |
| `POST /admin/branches/:id/reactivate` | `branch.reactivate` | CU-09 | administrador³ |
| `GET /admin/audit/branches` | `auditReport.viewBranches` | — | administrador |
| `GET /admin/audit/sessions` | `auditReport.viewSessions` | — | administrador |
| `GET /recruiters` | `recruiter.list` | CU-12 | administrador³ |
| `GET /personas/me` | `persona.viewOwn` | CU-12 | recruiter³ |
| `PATCH /personas/me` | `persona.updateOwn` | CU-12 | recruiter³ |
| `GET /chat/:applicationId/messages` | `chat.list` | — | postulante, recruiter |
| `POST /chat/:applicationId/messages` | `chat.send` | — | postulante, recruiter |
| `GET /chat/:applicationId/attachments/:fileName` | `chat.viewAttachment` | — | postulante, recruiter |
| `GET /cv-versions` | `cv.list` | CU-16 | postulante |
| `POST /cv-versions` | `cv.create` | CU-16 | postulante |
| `POST /cv-versions/:id/file` | `cv.upload` | CU-16 | postulante |
| `POST /cv-versions/:id/output` | `cv.setOutput` | CU-16 | postulante |
| `PATCH /cv-versions/:id/snapshot-vacante` | `cv.setSnapshotVacante` | CU-16 | postulante |
| `POST /cv-versions/:id/archive` | `cv.archive` | CU-16 | postulante |
| `PATCH /cv-versions/:id` | `cv.update` | CU-16 | postulante⁵ |
| `POST /cv-versions/:id/unarchive` | `cv.unarchive` | CU-16 | postulante |
| `GET /cv-versions/:id/file` | `cv.viewFile` | CU-16 | postulante |
| `GET /analytics/overview` | `analytics.overview` | CU-10, CU-11 | postulante, recruiter |
| `GET /followup` | `followup.list` | CU-13 | postulante, recruiter |
| `POST /followup/:ramaId/done` | `followup.resolve` | CU-13 | postulante, recruiter |
| `GET /vacantes` | `vacante.list` | CU-02 | postulante |
| `GET /vacantes/mias` | `vacante.listOwn` | CU-26 | recruiter |
| `GET /vacantes/alcance` | `vacante.reach` | CU-26 | recruiter |
| `GET /vacantes/:id` | `vacante.view` | CU-26, CU-29 | postulante, recruiter |
| `POST /vacantes` | `vacante.create` | CU-26 | recruiter |
| `PATCH /vacantes/:id` | `vacante.update` | CU-26 | recruiter |
| `POST /vacantes/:id/pausar` | `vacante.pause` | CU-26 | recruiter |
| `POST /vacantes/:id/reanudar` | `vacante.resume` | CU-26 | recruiter |
| `POST /vacantes/:id/renovar` | `vacante.renew` | CU-26 | recruiter |
| `POST /vacantes/:id/cerrar` | `vacante.close` | CU-26 | recruiter |
| `DELETE /vacantes/:id` | `vacante.discard` | CU-26 | recruiter |
| `POST /vacantes/:id/postulaciones` | `vacante.apply` | CU-02 | postulante |
| `POST /vacantes/:id/candidatos` | `vacante.addCandidate` | CU-02 | recruiter |
| `GET /postulantes` | `postulante.list` | CU-02 | recruiter |
| `GET /suscripciones` | `suscripcion.list` | CU-27 | postulante |
| `GET /suscripciones/coincidencias` | `suscripcion.preview` | CU-27 | postulante |
| `POST /suscripciones` | `suscripcion.create` | CU-27 | postulante |
| `PATCH /suscripciones/:id` | `suscripcion.update` | CU-27 | postulante |
| `POST /suscripciones/:id/pausar` | `suscripcion.pause` | CU-27 | postulante |
| `POST /suscripciones/:id/activar` | `suscripcion.activate` | CU-27 | postulante |
| `DELETE /suscripciones/:id` | `suscripcion.delete` | CU-27 | postulante |
| `GET /notificaciones` | `notificacion.list` | CU-29 | postulante, recruiter |
| `GET /notificaciones/no-leidas` | `notificacion.countUnread` | CU-29 | postulante, recruiter |
| `POST /notificaciones/leer-todas` | `notificacion.markAllRead` | CU-29 | postulante, recruiter |
| `POST /notificaciones/:id/abrir` | `notificacion.open` | CU-29 | postulante, recruiter |
| `POST /notificaciones/:id/no-leida` | `notificacion.markUnread` | CU-29 | postulante, recruiter |
| `POST /notificaciones/:id/archivar` | `notificacion.archive` | CU-29 | postulante, recruiter |
| `GET /preferencias-notificacion` | `preferencia.view` | CU-30 | postulante, recruiter |
| `PUT /preferencias-notificacion` | `preferencia.update` | CU-30 | postulante, recruiter |
| `POST /preferencias-notificacion/restablecer` | `preferencia.reset` | CU-30 | postulante, recruiter |
| `GET /plantillas` | `plantilla.list` | CU-21 | recruiter⁶ |
| `GET /plantillas/:id` | `plantilla.view` | CU-21 | recruiter⁶ |
| `POST /plantillas` | `plantilla.create` | CU-21 | recruiter⁶ |
| `PATCH /plantillas/:id` | `plantilla.update` | CU-21 | recruiter⁶ |
| `POST /plantillas/:id/publicar` | `plantilla.publish` | CU-21 | recruiter⁶ |
| `POST /plantillas/:id/derivar` | `plantilla.derive` | CU-21 | recruiter⁶ |
| `POST /plantillas/:id/archivar` | `plantilla.archive` | CU-21 | recruiter⁶ |
| `DELETE /plantillas/:id` | `plantilla.discard` | CU-21 | recruiter⁶ |
| `GET /evaluaciones` | `evaluacion.list` | CU-22, CU-23, CU-24 | postulante, recruiter⁷ |
| `GET /evaluaciones/:id` | `evaluacion.view` | CU-22, CU-23, CU-24 | postulante, recruiter⁷ |
| `GET /evaluaciones/plantillas?ramaId=` | `evaluacion.listPlantillas` | CU-22 | recruiter⁶ |
| `POST /evaluaciones` | `evaluacion.assign` | CU-22 | recruiter⁶ |
| `POST /evaluaciones/:id/iniciar` | `evaluacion.start` | CU-23 | postulante⁸ |
| `GET /evaluaciones/:id/intento` | `evaluacion.viewAttempt` | CU-23 | postulante⁸ |
| `PUT /evaluaciones/:id/respuestas/:preguntaId` | `evaluacion.answer` | CU-23 | postulante⁸ |
| `POST /evaluaciones/:id/entregar` | `evaluacion.submit` | CU-23 | postulante⁸ |
| `GET /evaluaciones/:id/correccion` | `evaluacion.viewCorrection` | CU-24 | recruiter⁹ |
| `PUT /evaluaciones/:id/correcciones/:respuestaId` | `evaluacion.correct` | CU-24 | recruiter⁹ |
| `POST /evaluaciones/:id/veredicto` | `evaluacion.issueVerdict` | CU-24 | recruiter⁹ |
| `GET /evaluaciones/:id/resultado` | `evaluacion.viewResult` | CU-25 | postulante, recruiter⁷ |
| `GET /security/catalog` | `security.viewCatalog` | CU-15 | administrador |
| `GET /security/groups` | `security.listGroups` | CU-15 | administrador |
| `POST /security/groups` | `security.createGroup` | CU-15 | administrador |
| `PATCH /security/groups/:id` | `security.updateGroup` | CU-15 | administrador |
| `DELETE /security/groups/:id` | `security.deleteGroup` | CU-15 | administrador |
| `GET /security/personas` | `security.listPersonas` | CU-15 | administrador |
| `POST /security/personas/:personaId/roots` | `security.assignRoot` | CU-15 | administrador |
| `DELETE /security/personas/:personaId/roots/:componenteId` | `security.removeRoot` | CU-15 | administrador |
| `GET /users` | `usuario.list` | CU-15 | administrador |
| `GET /users/:id` | `usuario.view` | CU-15 | administrador |
| `GET /backup` | `backup.list` | — | administrador² |
| `POST /backup` | `backup.create` | — | administrador² |
| `GET /backup/:fileName/verify` | `backup.verify` | — | administrador² |
| `POST /backup/:fileName/restore` | `backup.restore` | — | administrador² |

¹ Which branch each role writes on is invariant 26, not the matrix: a published branch is its responsible Recruiter's, an external one its Postulante's.

² An Administrador created before these codes existed does not hold the "Administración de respaldos" root. Assign it from the matrix screen; it applies from the next login.

³ Migration `0013` grants the "Administración de ramas" and "Datos de contacto" roots to the accounts that already exist.

⁴ Only the branch's responsible Recruiter gets the file; anyone else gets 404.

⁵ From the first Application that uses a CvVersion, its `name`, cover letter and file are frozen (invariant 27): changing one, or uploading a file, answers 409 `CV_EN_USO`.

⁶ Migration `0018` grants the "Evaluaciones técnicas" root to the Recruiters that already exist.

⁷ Held through the "Pipeline" root, so existing accounts need no grant. Each caller reads the evaluations of the branches they are a party to.

⁸ Migration `0022` grants the "Rendición de evaluaciones" root to the Postulantes that already exist. Only the branch's Postulante takes its test; anyone else gets 404. No response of these routes carries which option is correct or a rubric.

⁹ Held through the "Evaluaciones técnicas" root, so existing Recruiters need no grant. Only the branch's responsible Recruiter corrects its test; anyone else, a previous responsible included, gets 404. These are the only routes that carry the rubrics, and the only ones that carry the observations of a correction (invariant 31).

The CV file, the cover letter, a Feedback's strengths, weaknesses and verdict, and the observations of a `CorreccionManual` are encrypted by the API before they are written (ADR-0102), with `ENCRYPTION_KEY`.

`analytics` covers the caller's own branches, or, for a Recruiter, the branches assigned to them; archived ones included. What the technical evaluations measured feeds it (RF25), all computed on read: a ROI counts as an interview a branch with an `Entrevista Técnica` Hito or an approved evaluation, once, here and in the `rendimiento` of `GET /cv-versions` alike; the heatmap counts the tests approved and failed of each technology; and in the skill gap each Postulante's latest test of a technology wins over a rejection or a Feedback, a failed one marked `measured`. `GET /evaluaciones/:id/resultado` also gives the Postulante, never the Recruiter, the ROI of the branch's CV version without and with that evaluation (`impacto`).

`GET /followup` covers the active branches the caller works on: the published ones assigned to them and their own external ones. It takes no parameter and writes nothing — reminders are raised by a daily job (08:00 Argentina). A branch asks for a follow-up after `FOLLOWUP_WARN_DAYS` without activity and is critical after `FOLLOWUP_CRITICAL_DAYS`; `POST /followup/:ramaId/done` silences it for one warning period, or until a Hito is added.

The matrix decides **which action** a caller may perform; the use case decides **on which data** — a Postulante's own branches and CV versions are scoped by owner in the use case, never in the Composite. The Administrador changes the matrix at runtime (groups and a Persona's roots); Acciones, Formularios and Modulos are seed data, because an Accion is bound to an endpoint in code. A change applies from each Persona's next login.

## Getting started

Run from the repo root (dependencies and Turborepo are wired there):

```sh
# 1. Install all workspace dependencies
pnpm install

# 2. Copy the env file and adjust as needed
cp apps/api/.env.example apps/api/.env

# 3. Start the dev Postgres (Docker) and apply migrations
pnpm --filter api db:up
pnpm --filter api db:migrate

# 4. Start the API in watch mode → http://localhost:3001
pnpm --filter api dev
```

Environment is read from `apps/api/.env` (copied from [`.env.example`](.env.example)): `PORT` (`3001`), `CORS_ORIGIN` (`http://localhost:3000`), `DATABASE_URL` (the dev `postgres` service), `JWT_SECRET` (at least 16 characters) and `JWT_EXPIRES_IN` (`1d`; a `Sesion` expires with its token). `ENCRYPTION_KEY` (base64 of 32 bytes, `openssl rand -base64 32`, no default: the API does not start without it) encrypts CV files, cover letters and a Feedback's strengths, weaknesses and verdict, and losing it loses them. `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` and `WEB_URL` configure the email copies of notifications; the defaults reach the development Mailpit (`pnpm --filter api mail:up`, inbox at http://localhost:8025). `FOLLOWUP_WARN_DAYS` (`7`) and `FOLLOWUP_CRITICAL_DAYS` (`15`) are the follow-up thresholds the daily job and every screen share; the first has to be the smaller one. `ADMIN_EMAIL`, `ADMIN_PASSWORD` and the optional `ADMIN_NOMBRE_COMPLETO` are read only by `db:seed`, which creates the first Administrador when both of the first two are set — there is no default password, and registration cannot create one. Three optional variables come from the process environment and are not in `apps/api/.env`: `UPLOADS_DIR` (`uploads`, the chat attachments), `BACKUP_DIR` (`backups`) and `BACKUP_RETENTION_COUNT` (`7`, the backups the daily one keeps). The permission matrix syncs itself every time the API boots. Every API restart, including a `--watch` reload, ends all sessions, so users sign in again. For the full operational detail — the seed (which is destructive to job-search data), the whole stack in Docker, troubleshooting — see [`docs/RUNBOOK.md`](../../docs/RUNBOOK.md).

## Database & migrations

Persistence is Drizzle ORM over Postgres. The schema lives in `src/database/schema/`; migrations are generated into `drizzle/` and configured by [`drizzle.config.ts`](drizzle.config.ts) (which reads `DATABASE_URL`).

- `db:generate` — diff the schema and **create** a new SQL migration in `drizzle/`.
- `db:migrate` — **apply** pending migrations to the dev database.
- `db:studio` — open Drizzle Studio to browse the dev database.

Two Postgres containers are defined in [`docker-compose.yml`](docker-compose.yml):

| Service | Port | Database | Used by |
|---------|------|----------|---------|
| `postgres` | `5432` | `api` | `pnpm --filter api dev` (the app) |
| `postgres-test` | `5433` | `api_test` | the integration/e2e test tiers |

The test tiers point at `postgres-test` via the **committed** [`.env.test`](.env.test) (non-secret — a fixed local URL, in the `.gitignore` allowlist). See [`docs/RUNBOOK.md`](../../docs/RUNBOOK.md) for the full DB ops sequence.

**Identity and security tables** (`src/database/schema/`; migrations `0003`–`0005`):

| Table | Holds |
|-------|-------|
| `usuarios` | The `Usuario`: `email`, `nombre_completo`, `password_hash`, `auth_provider`, `intentos_fallidos`. No role column — the role is the Persona's `tipo` |
| `personas` | One per `Usuario` (unique `usuario_id`); `tipo` is `recruiter`, `postulante` or `administrador`. A Recruiter's optional `linkedin` comes with migration `0012` |
| `sesiones` | One row per login: `usuario_id`, `token_jwt` (the token's **SHA-256**, never the token), `fecha_emision`, `fecha_expiracion`. A row is never deleted — logout moves the expiry to now |
| `componentes` | The Composite's nodes, one row each: `tipo` (`grupo` \| `accion`), `nombre`, `descripcion`, `codigo_accion`, `formulario_id`, and `padre_id` (a node has at most one parent) |
| `formularios`, `modulos` | The catalog that groups Acciones for `GET /security/matrix` and the Administrador's screen; outside the tree |
| `persona_componentes` | The roots each Persona holds — one or more, shared groups |

**Publication and notification tables** (migration `0008`; `0009` grants the new groups and default preferences to the accounts that already exist):

| Table | Holds |
|-------|-------|
| `vacantes` | Published and external vacancies together, told apart by `recruiter_usuario_id` (ADR-0104) |
| `suscripciones`, `suscripcion_coincidencias` | A Postulante's alerts, and the vacancies each one notified |
| `notificaciones` | One row per event and recipient (unique `usuario_id`, `tipo`, `clave_evento`), with the email copy's progress in `estado_email` |
| `preferencias_notificacion` | One row per `Usuario` and notification type |

**Evaluation tables:**

| Table | Holds |
|-------|-------|
| `plantillas_test`, `preguntas`, `opciones_respuesta` | The bank of test templates, one row per version (migration `0017`) |
| `evaluaciones_tecnicas` | One row per assignment of a template to a branch: deadline, state and outcome (migration `0019`) |
| `respuestas_candidato` | The Postulante's answer to each question they answered, one per question, with its score once corrected (migration `0021`; migration `0022` gives existing Postulantes the permission to take a test) |
| `correcciones_manuales` | The Recruiter's score of each answered code item, one per answer, with its observations (encrypted) and who scored it (migration `0023`) |
| `resultados_tecnologia` | The score of each corrected evaluation per technology, and whether it reaches the template's proportion (migration `0024`) |
| `recordatorios` | The follow-up's reminders and, in the rows with an `evaluacion_id`, the reminder of a test's deadline (migration `0020`) |

## Scripts

Run from the repo root, scoped with `--filter api` (e.g. `pnpm --filter api dev`).

**App**

| Command | What it does |
|---------|--------------|
| `pnpm --filter api dev` | Start the API in watch mode (`nest start --watch`) on `:3001` |
| `pnpm --filter api build` | Compile to `dist/` (`nest build`, CommonJS) |
| `pnpm --filter api start` | Run the compiled server (`node dist/main.js`) |
| `pnpm --filter api lint` | Lint with Biome (`biome lint .`) |
| `pnpm --filter api check-types` | Type-check with `tsc --noEmit` |

**Test**

| Command | What it does |
|---------|--------------|
| `pnpm --filter api test` | Unit tier — `*.spec.ts`, no DB, safe to run anywhere |
| `pnpm --filter api test:int` | Adapter-integration tier — `*.int.spec.ts`, real Drizzle vs the test DB |
| `pnpm --filter api test:e2e` | E2E tier — `*.e2e-spec.ts`, full `AppModule` over HTTP (supertest) |
| `pnpm --filter api test:db` | Both DB tiers in sequence (`test:int` then `test:e2e`) |

**Database**

| Command | What it does |
|---------|--------------|
| `pnpm --filter api db:generate` | Create a migration from schema changes (`drizzle-kit generate`) |
| `pnpm --filter api db:migrate` | Apply pending migrations to the dev DB |
| `pnpm --filter api db:studio` | Open Drizzle Studio on the dev DB |
| `pnpm --filter api db:seed` | Sync the permission matrix, seed the demo data and — with `ADMIN_EMAIL`/`ADMIN_PASSWORD` — the first Administrador; empties job-search data first, see the runbook |
| `pnpm --filter api db:studio:test` | Open Drizzle Studio on the test DB (via `.env.test`) |
| `pnpm --filter api db:up` | Start the dev `postgres` container (detached) |
| `pnpm --filter api db:down` | Stop the dev `postgres` container |
| `pnpm --filter api db:logs` | Follow the dev `postgres` logs |
| `pnpm --filter api db:reset` | Stop the DB services and wipe their data volumes |
| `pnpm --filter api db:test:up` | Start the `postgres-test` container (detached) |
| `pnpm --filter api db:test:down` | Stop the `postgres-test` container |
| `pnpm --filter api db:test:migrate` | Apply migrations to the test DB (via `.env.test`) |

## Testing

Vitest is split into **three tiers** by how much of the real stack each exercises:

| Tier | Naming | Command | Exercises | Needs DB? |
|------|--------|---------|-----------|-----------|
| **Unit** | `*.spec.ts` | `pnpm --filter api test` | One class in isolation; all deps (`AppLogger`, ports, `EventEmitter2`) mocked | No |
| **Adapter integration** | `*.int.spec.ts` | `pnpm --filter api test:int` | A `infrastructure/` repository against real Drizzle + the test Postgres | Yes |
| **E2E** | `*.e2e-spec.ts` | `pnpm --filter api test:e2e` | The full `AppModule` booted via `@nestjs/testing`, driven over HTTP (supertest) | Yes |

**DB-tier precondition** — the two DB tiers need `postgres-test` up and migrated first:

```sh
pnpm --filter api db:test:up        # start postgres-test
pnpm --filter api db:test:migrate   # apply drizzle/*.sql to it
pnpm --filter api test:db           # test:int then test:e2e
pnpm --filter api db:test:down      # tear down when done
```

Only the unit tier (`pnpm --filter api test`) is DB-free and safe to run headless/in CI. Schema-shape tests (Zod parsing/validation) live in [`@repo/models`](../../packages/models), not here. See [`.agents/rules/testing-strategy.md`](.agents/rules/testing-strategy.md) for tier selection, the `.env.test`/`postgres-test` contract, and why the e2e config carries the SWC decorator-metadata plugin.

## Docker

[`Dockerfile`](Dockerfile) builds a **turbo-pruned** production image (multi-stage — `turbo prune api --docker`, install, build, run as a non-root user, `EXPOSE 3001`). Its **build context is the repo root**:

```sh
docker build -f apps/api/Dockerfile -t api .
```

The full containerized stack (Postgres + API + web) is wired in the root [`docker-compose.yml`](../../docker-compose.yml). The app-scoped [`docker-compose.yml`](docker-compose.yml) here only provides the local Postgres dependencies (dev + test). See [`docs/RUNBOOK.md`](../../docs/RUNBOOK.md) for the full stack lifecycle.

## Domain

Canonical entities and events (`Usuario`, `Persona`, `Sesion`, the permission-matrix classes, the `user.created` event) live in the repo-root domain glossary — [`.agents/ubiquitous-language.md`](../../.agents/ubiquitous-language.md) — and its product invariants in [`.agents/ubiquitous-language-invariants.md`](../../.agents/ubiquitous-language-invariants.md). Read them before touching domain types; the Drizzle `usuarios` table mirrors the `@repo/models` `Usuario` shape. In the security and identity scope the code takes the academic spec's names literally (`Usuario`, `ListaUsuarios`, `nombreCompleto`, `agregar`/`remover`) — [ADR-0101](../../.agents/adr/0101-code-follows-the-spec-class-diagram-first.md).

Each `Usuario` composes a `Persona` (`usuario_id`, unique FK), specialized by a `tipo` discriminant into `Recruiter`, `Postulante` or `Administrador`, persisted in the `personas` table (single-table-with-discriminator) and created at registration by `modules/persona/`, except the Administrador, which only `db:seed` creates. The `Usuario` stores no role: `obtenerRol()` returns its Persona's `tipo`, fixed for life. `passwordHash` never leaves `apps/api`. `cv_versions` also carries a nullable `snapshot_vacante_id` (FK → `vacantes`) — the `VersionPerfil → Vacante` snapshot reference set via `PATCH /cv-versions/:id/snapshot-vacante`, alongside (not replacing) `applications.vacante_id`.

**Security flow.** Login and registration call `IniciarSesionUseCase`, which signs the JWT, loads the Persona's permission tree from the database, persists a `Sesion` holding the token's SHA-256, and has the `Sesion` initialize its `ContextoSeguridad` — once, so permissions are resolved when a session starts and a grant change applies from the next login. `JwtAuthGuard` then requires a live `Sesion` on every request (a database lookup) and puts its `ContextoSeguridad` on the request; `PermissionsGuard` checks the handler's `@RequiereAccion` against it. The design assumes a single API instance — the contexts are in process memory, so a restart ends every session. Design walk-through: [`docs/DOCUMENTACION.md`](../../docs/DOCUMENTACION.md).

## Related docs

- [Root `README.md`](../../README.md) — monorepo overview, workspace layout, and getting started.
- [`AGENTS.md`](AGENTS.md) — canonical agent guidance for this app (commands, architecture, testing).
- [`.agents/rules/use-case-based-architecture.md`](.agents/rules/use-case-based-architecture.md) — the full hexagonal / use-case rule.
- [`.agents/rules/testing-strategy.md`](.agents/rules/testing-strategy.md) — the 3-tier test strategy and test-DB contract.
- [Root `.agents/ubiquitous-language.md`](../../.agents/ubiquitous-language.md) — the domain glossary.
- [`docs/DOCUMENTACION.md`](../../docs/DOCUMENTACION.md) — the Composite and Factory patterns of the security module, end to end.
- [apps/web](../web/README.md) — the Next.js frontend that consumes this API.
- [`docs/RUNBOOK.md`](../../docs/RUNBOOK.md) — operations runbook (setup, databases, Docker, troubleshooting).
