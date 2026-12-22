# Plan: Publications and Notifications (Iteration 2)

> Status: **completed**
> Created: 2026-12-21
> Updated: 2026-12-22
> Spec: `.agents/specs/2026-12-21-publications-and-notifications.md`

## Goal

Implement RF_Core_26–30 (CU-26–30) in the API and the web app: vacancy publishing with a life
cycle, alert subscriptions, notification emission over two channels, the notification center and
the notification preferences.

## Context

- **Today.** `vacantes` holds only what a hand-typed Application needs (`DrizzleBranchRepository`
  finds or creates the row from free text). There is no vacancy, subscription, notification or
  preference endpoint. `applications.recruiter_usuario_id` exists and grants a recruiter access
  (`visibleTo`), but nothing writes it, so the chat never has a second participant.
- **Trigger.** Iteration 2 is specified and not implemented.
- **Constraints.**
  - Every protected endpoint has its own Accion (invariant 10). 35 today, 62 after this plan.
  - Ownership is enforced by use cases and repositories, never by the matrix (invariant 15).
  - Permissions resolve at login (invariant 13): users must sign in again after the migration.
  - A domain event is emitted after persistence.
  - UI text and user-facing error messages are product content, in Spanish; code comments, test
    names and documents under `.agents/` are in English (S20, ADR-0024).
- **Before starting.** Run `pnpm install` (`@nestjs/schedule` is in the lockfile but missing from
  `node_modules`). The database tiers need Docker running. Work on the branch
  `feature/publications-and-notifications`, cut from `main`. Never run `db:seed` or `db:reset`
  against the developer's database without asking: both delete data.

## Affected Files

Paths under `apps/api/src/modules/` are shortened to `modules/`; `[+spec]` means a unit spec is
created beside the file.

| Action | File Path | Purpose |
|--------|-----------|---------|
| CREATE | `packages/models/src/schemas/tecnologia.schema.ts` + `.test.ts` | Technology catalog |
| MODIFY | `packages/models/src/schemas/vacante.schema.ts` + `.test.ts` | Vacancy life cycle and requests |
| CREATE | `packages/models/src/schemas/suscripcion.schema.ts` + `.test.ts` | Subscription shapes, matching rule |
| CREATE | `packages/models/src/schemas/notificacion.schema.ts` + `.test.ts` | Notification and preference shapes |
| MODIFY | `packages/models/src/index.ts` | Export them |
| MODIFY | `apps/api/src/database/schema/vacantes.schema.ts`, `hitos.schema.ts`, `index.ts` | New columns, exports |
| CREATE | `apps/api/src/database/schema/{suscripciones,suscripcion-coincidencias,notificaciones,preferencias-notificacion}.schema.ts` | New tables |
| CREATE | `apps/api/drizzle/0008_*.sql` + `drizzle/meta/*` | Generated schema migration |
| CREATE | `apps/api/drizzle/0009_*.sql` + `drizzle/meta/*` | Custom data migration: grants and preferences |
| MODIFY | `modules/security/domain/catalogo-matriz.ts` + `.spec.ts` | 27 Acciones, 5 groups, 3 modules, 6 forms |
| MODIFY | `modules/security/application/factories/matriz-permisos.factory.ts` + its spec | Default roots |
| MODIFY | `apps/api/src/common/guards/endpoint-permissions.audit.spec.ts` | 62 codes, 62 handlers |
| MODIFY | `apps/api/test/administracion-matriz.e2e-spec.ts` | Asserts the catalog size: 62 Acciones, 9 Modulos |
| MODIFY | `apps/api/src/config/env.validation.spec.ts` | Compares the whole env, which gains the SMTP defaults |
| MODIFY | `apps/web/test/session-fixture.ts` | New codes of the Postulante |
| CREATE | `apps/api/src/shared/time/fecha-argentina.ts` [+spec] | `hoyArgentina()` |
| CREATE | `modules/publicaciones/**` [+specs] | Vacancies and subscriptions (steps 7–11) |
| MODIFY | `modules/branches/**` | Applying, clone rules, field privacy, event authors (steps 12–14) |
| CREATE | `modules/branches/presentation/postulaciones.controller.ts` | `POST /vacantes/:id/postulaciones` |
| MODIFY | `modules/followup/**` | Daily reminders (step 15) |
| MODIFY | `modules/chat/application/use-cases/send-message.use-case.ts`, `modules/chat/domain/chat.repository.ts`, `modules/chat/infrastructure/drizzle-chat.repository.ts` | Emit `mensaje.enviado` |
| CREATE | `modules/chat/domain/events/mensaje-enviado.event.ts` | Event |
| CREATE | `modules/persona/domain/events/persona-created.event.ts` | Event |
| MODIFY | `modules/auth/application/use-cases/register.use-case.ts` + spec | Emit `persona.created` |
| CREATE | `modules/notificaciones/**` [+specs] | Emission, channels, inbox, preferences (steps 16–20) |
| MODIFY | `apps/api/src/config/env.validation.ts`, `apps/api/src/main.ts`, `apps/api/src/app.module.ts` | SMTP variables, WebSocket adapter, modules |
| MODIFY | `apps/api/package.json`, `apps/web/package.json`, `pnpm-lock.yaml` | Dependencies |
| MODIFY | `apps/api/docker-compose.yml`, `docker-compose.yml`, `apps/api/.env.example`, `apps/api/.env.test` | Mailpit and SMTP variables |
| MODIFY | `modules/backup/infrastructure/drizzle-backup.service.ts` | New tables, restore order (step 21) |
| CREATE | `modules/backup/infrastructure/drizzle-backup.service.int.spec.ts` | Backup round trip |
| MODIFY | `apps/api/src/database/seed.ts` | Delete order, demo recruiter and vacancies |
| CREATE | `apps/api/test/{publicaciones,suscripciones,notificaciones}.e2e-spec.ts` | E2E tier |
| MODIFY | `apps/api/test/permisos-por-rol.e2e-spec.ts` | New codes per role |
| CREATE | `apps/web/services/{vacantes,suscripciones,notificaciones}.service.ts` | API calls |
| CREATE | `apps/web/hooks/*` (step 23) | One hook per query or mutation |
| CREATE | `apps/web/features/{publicaciones,vacantes,alertas,notificaciones}/**` + `.test.tsx` | Screens |
| CREATE | `apps/web/app/(dashboard)/{publicaciones,publicaciones/nueva,publicaciones/[id]/editar,vacantes/[id],alertas,notificaciones,configuracion/notificaciones}/page.tsx` | Routes |
| CREATE | `apps/web/components/tecnologias-input.tsx` + `.test.tsx` | Chip selector over the catalog |
| MODIFY | `apps/web/config/permissions.config.ts` + `.test.ts`, `apps/web/components/sidebar.tsx` + `.test.tsx` | Menu, routes, unread badge |
| MODIFY | `.agents/ubiquitous-language.md`, `-invariants.md`, `-index.md`, `-changelog.md` | Glossary (step 26) |
| CREATE | `.agents/adr/0104-external-and-published-vacancies-share-one-table.md` | ADR |
| MODIFY | `docs/{DOCUMENTACION,ARQUITECTURA,GUIA-ARQUITECTURA-JOBBRANCH,MANUAL-USUARIO,GESTION-RIESGOS,RUNBOOK}.md`, `apps/api/README.md` | Documentation of what this plan adds |

## Step-by-Step Implementation

### Stage A — Shared contracts, schema and permissions

**Step 1 — Technology catalog.** `packages/models/src/schemas/tecnologia.schema.ts`.

```ts
export const TECNOLOGIAS = ["React", "Next.js", "Angular", "Vue", "TypeScript", "JavaScript", "Node.js", "NestJS",
  "Java", "Spring", "Kotlin", "Swift", "C#", ".NET", "Python", "Django", "Spark", "Go", "PHP", "Ruby",
  "PostgreSQL", "SQL Server", "MySQL", "MongoDB", "Redis", "Docker", "Kubernetes", "AWS", "Azure", "GCP",
  "Terraform", "Cypress", "Playwright", "GraphQL"] as const;
export const tecnologiaSchema = z.enum(TECNOLOGIAS);
/** Sorted and without repeats, so two selections with the same members compare equal. */
export const tecnologiasSchema = z.array(tecnologiaSchema).transform((t) => [...new Set(t)].sort());
```

*Why:* one list for vacancies and alerts is what makes matching exact (decision 5). The existing
`Application.techStack` stays free text.

**Step 2 — Vacancy schema.** `vacante.schema.ts`. `vacanteSchema` keeps its fields and gains:

```ts
export const modalidadSchema = z.enum(["Remoto", "Híbrido", "Presencial"]);
export const senioritySchema = z.enum(["Junior", "Semi Senior", "Senior"]);
export const vacanteEstadoSchema = z.enum(["Borrador", "Publicada", "Pausada", "Vencida", "Cerrada"]);
// added to vacanteSchema; empresaId becomes nullable (a Borrador may lack it)
recruiterUsuarioId: z.uuid().nullable(),   // null = external vacancy, typed by a Postulante
estado: vacanteEstadoSchema.nullable(),    // null exactly when recruiterUsuarioId is null
modalidad: modalidadSchema.nullable(), seniority: senioritySchema.nullable(),
fechaPublicacion: z.coerce.date().nullable(), fechaVencimiento: z.iso.date().nullable(), fechaCierre: z.coerce.date().nullable(),
```

`vacanteSchema.descripcion` loses its `.min(1)` (a Borrador may lack it). Also export:

- `guardarBorradorSchema`: `titulo` required; `empresa`, `descripcion`, `tecnologias`, `modalidad`,
  `seniority`, `fechaVencimiento` optional.
- `publicarVacanteSchema`: all of them required, `tecnologias` with at least one. Messages in Spanish.
  "Future date" is checked by the domain, which owns the clock.
- `guardarVacanteSchema = z.discriminatedUnion("publicar", [...])`: `{ publicar: false, ...borrador }`
  or `{ publicar: true, ...publicar }`. This is the body of `POST /vacantes` and `PATCH /vacantes/:id`.
- `renovarVacanteSchema { fechaVencimiento }`, `cerrarVacanteSchema { confirmar: boolean }`,
  `postularseSchema { cvVersionId: uuid }`.
- `criteriosQuerySchema`: `tecnologias` as a comma-separated string, optional `modalidad` and `seniority`.
- `misPublicacionesSchema`: `items` of `vacante + { empresa: string | null, ramas, ramasActivas }`.
- `vacanteDetalleSchema`: `vacante + { empresa, recruiterNombre, admiteRamas, ramaPropiaId: uuid | null }`.

**Step 3 — Subscription schema.** `suscripcion.schema.ts`: `suscripcionEstadoSchema` (`Activa`,
`Pausada`), `suscripcionSchema` (`id`, `usuarioId`, `tecnologias`, `modalidad | null`,
`seniority | null`, `estado`, `fechaCreacion`), `guardarSuscripcionSchema` (at least one
technology), `suscripcionListadoSchema` (`items` with `vacantesNotificadas`, `activas`, `maximo`)
and `MAX_SUSCRIPCIONES_ACTIVAS = 5`.

**Step 4 — Notification schema.** `notificacion.schema.ts`.

```ts
export const notificacionTipoSchema = z.enum(["NUEVA_VACANTE", "CAMBIO_ESTADO_RAMA", "RECORDATORIO_SEGUIMIENTO", "MENSAJE_RECIBIDO", "RESULTADO_EVALUACION"]);
export const notificacionEstadoSchema = z.enum(["Pendiente", "Entregada", "Leída", "Archivada", "Cancelada"]);
export const tipoOrigenSchema = z.enum(["Vacante", "Rama", "Chat", "Evaluacion"]);
export const TIPOS_POR_ROL = {
  postulante: ["NUEVA_VACANTE", "CAMBIO_ESTADO_RAMA", "RECORDATORIO_SEGUIMIENTO", "MENSAJE_RECIBIDO", "RESULTADO_EVALUACION"],
  recruiter: ["CAMBIO_ESTADO_RAMA", "RECORDATORIO_SEGUIMIENTO", "MENSAJE_RECIBIDO", "RESULTADO_EVALUACION"],
  administrador: [],
} as const satisfies Record<PersonaTipo, readonly NotificacionTipo[]>;
export const esObligatoria = (rol: PersonaTipo, tipo: NotificacionTipo) => rol === "recruiter" && tipo === "RECORDATORIO_SEGUIMIENTO";
```

Plus `notificacionSchema` (`id`, `tipo`, `titulo`, `mensaje`, `fechaEmision`, `fechaLectura | null`,
`estado`, `tipoOrigen`, `idOrigen`; no email fields), `listarNotificacionesQuerySchema`
(`vista`: `todas | no-leidas | archivadas`, optional `tipo`, optional cursor `antesDe`, `limite` ≤ 50),
`notificacionListadoSchema { items, siguiente }`, `aperturaNotificacionSchema { notificacion, accesible }`,
`preferenciaNotificacionSchema { tipo, habilitada, recibirEmail, obligatoria }` and
`guardarPreferenciasSchema` (array without repeated `tipo`). Export every file from `index.ts`.

**Step 5 — Tables and migrations.** Follow `recordatorios.schema.ts` for style.

- `vacantes`: `recruiter_usuario_id` (FK `usuarios`, nullable), `estado`, `modalidad`, `seniority`,
  `fecha_publicacion` timestamptz, `fecha_vencimiento` date, `fecha_cierre` timestamptz,
  `suscriptores_notificados_en` timestamptz (step 18);
  `empresa_id` drops `NOT NULL`. Checks: `(recruiter_usuario_id is null) = (estado is null)` and
  `estado is not distinct from 'Borrador' or empresa_id is not null`. Index on
  `(estado, fecha_vencimiento)` and on `recruiter_usuario_id`.
- `hitos.autor_id`: FK `usuarios`, nullable (SPEC `HitoProceso.autorId`). Null means the owner.
- `suscripciones`: `id`, `usuario_id` FK, `tecnologias text[]`, `modalidad`, `seniority`, `estado`,
  `fecha_creacion`.
- `suscripcion_coincidencias`: PK `(suscripcion_id, vacante_id)`, both FKs.
- `notificaciones`: `id`, `usuario_id` FK, `tipo`, `titulo`, `mensaje`, `fecha_emision`,
  `fecha_lectura`, `estado`, `tipo_origen`, `id_origen` (no FK: the origin may vanish),
  `clave_evento`, `intentos_email` int default 0, `estado_email` (`Pendiente`, `Enviado`, `Fallido`,
  `Omitido`, or null when no copy was requested), `proximo_envio_email` timestamptz. Unique
  `(usuario_id, tipo, clave_evento)`; index `(usuario_id, estado, fecha_emision)`.
- `preferencias_notificacion`: `id`, `usuario_id` FK, `tipo`, `habilitada`, `recibir_email`,
  `obligatoria`; unique `(usuario_id, tipo)`.

Run `pnpm --filter api db:generate` for `0008`. Every existing `vacantes` row stays valid: it is
external, with both new keys null. Then `pnpm --filter api exec drizzle-kit generate --custom` for
`0009`, which runs once per database:

```sql
INSERT INTO componentes (id, tipo, nombre, descripcion) VALUES (<the five groups of step 6>) ON CONFLICT (id) DO NOTHING;
INSERT INTO persona_componentes (persona_id, componente_id)
  SELECT p.id, g.id FROM personas p JOIN (VALUES (<rol>, <group id>::uuid), …) g(tipo, id) ON g.tipo = p.tipo ON CONFLICT DO NOTHING;
INSERT INTO preferencias_notificacion (usuario_id, tipo, habilitada, recibir_email, obligatoria)
  SELECT p.usuario_id, t.tipo, true, false, p.tipo = 'recruiter' AND t.tipo = 'RECORDATORIO_SEGUIMIENTO'
  FROM personas p JOIN (VALUES (<rol>, <tipo>), …) t(rol, tipo) ON t.rol = p.tipo ON CONFLICT DO NOTHING;
```

*Why a migration:* it runs exactly once, so a grant an Administrador removes later stays removed
(decision 6). The boot sync hands roots only to Personas that have none.

**Step 6 — Permission catalog.** `catalogo-matriz.ts`. Permanent ids:

| Kind | Key | Id |
|------|-----|----|
| Modulo | PUBLICACIONES "Publicaciones" | `96c10590-84cf-4ecb-93dd-1be11cb4db86` |
| Modulo | ALERTAS "Alertas" | `65f83945-8a21-4b27-a7a2-1821aad4b09d` |
| Modulo | NOTIFICACIONES "Notificaciones" | `802c26cf-0a99-4d88-bbae-780c017c40da` |
| Formulario | MIS_PUBLICACIONES | `66f18418-56a2-442a-8d8f-89c9d11d0328` |
| Formulario | FORMULARIO_VACANTE | `1308b06f-d75b-4d5d-9371-7a3f7c4ad309` |
| Formulario | DETALLE_VACANTE | `23b7f1c2-3cab-471a-b8dc-73d9b4c9e13c` |
| Formulario | MIS_ALERTAS | `e56d21b0-be46-40cc-b00c-b3724193dbe0` |
| Formulario | CENTRO_NOTIFICACIONES | `9ea0d239-df09-435d-8500-4c92add34ec1` |
| Formulario | PREFERENCIAS_NOTIFICACION | `ace5a4f0-e54b-4b05-8d4c-0ecd6e8ced89` |
| Grupo (root) | PUBLICACIONES — recruiter | `280e7c15-7797-4d33-9af7-f1cb3e2d34d4` |
| Grupo (root) | CONSULTA_VACANTES — both roles | `836c36d9-8d6d-4f85-9240-faa266b17a4b` |
| Grupo (root) | POSTULACION — postulante | `903c4ad2-9ecc-4a57-902e-304f0eabad22` |
| Grupo (root) | ALERTAS — postulante | `6bbaa340-1ba5-4e39-b0b1-76428cfa751e` |
| Grupo (root) | NOTIFICACIONES — both roles | `155fd3a1-730e-40cc-b190-b34c6a796c00` |

`PostulanteMatrizFactory` adds CONSULTA_VACANTES, POSTULACION, ALERTAS, NOTIFICACIONES;
`RecruiterMatrizFactory` adds PUBLICACIONES, CONSULTA_VACANTES, NOTIFICACIONES. Acciones:

| Code | Endpoint | Group | CU |
|------|----------|-------|----|
| `vacante.listOwn` | `GET /vacantes/mias` | PUBLICACIONES | 26 |
| `vacante.create` | `POST /vacantes` | PUBLICACIONES | 26 |
| `vacante.update` | `PATCH /vacantes/:id` | PUBLICACIONES | 26 |
| `vacante.pause` / `.resume` / `.renew` / `.close` | `POST /vacantes/:id/{pausar,reanudar,renovar,cerrar}` | PUBLICACIONES | 26 |
| `vacante.discard` | `DELETE /vacantes/:id` | PUBLICACIONES | 26 |
| `vacante.reach` | `GET /vacantes/alcance` | PUBLICACIONES | 26 |
| `vacante.view` | `GET /vacantes/:id` | CONSULTA_VACANTES | 26, 29 |
| `vacante.apply` | `POST /vacantes/:id/postulaciones` | POSTULACION | 02 |
| `suscripcion.list` / `.create` | `GET`, `POST /suscripciones` | ALERTAS | 27 |
| `suscripcion.preview` | `GET /suscripciones/coincidencias` | ALERTAS | 27 |
| `suscripcion.update` / `.delete` | `PATCH`, `DELETE /suscripciones/:id` | ALERTAS | 27 |
| `suscripcion.pause` / `.activate` | `POST /suscripciones/:id/{pausar,activar}` | ALERTAS | 27 |
| `notificacion.list` | `GET /notificaciones` | NOTIFICACIONES | 29 |
| `notificacion.countUnread` | `GET /notificaciones/no-leidas` | NOTIFICACIONES | 29 |
| `notificacion.open` / `.markUnread` / `.archive` | `POST /notificaciones/:id/{abrir,no-leida,archivar}` | NOTIFICACIONES | 29 |
| `notificacion.markAllRead` | `POST /notificaciones/leer-todas` | NOTIFICACIONES | 29 |
| `preferencia.view` / `.update` | `GET`, `PUT /preferencias-notificacion` | NOTIFICACIONES | 30 |
| `preferencia.reset` | `POST /preferencias-notificacion/restablecer` | NOTIFICACIONES | 30 |

Declare literal routes (`mias`, `alcance`) before `:id`. Raise the exact count from 35 to 62 in
`catalogo-matriz.spec.ts`, the audit spec, `administracion-matriz.e2e-spec.ts` (also 6 to 9 Modulos) and
the catalog comment. The audit stays red until step 20.

### Stage B — Publications (CU-26, CU-27)

Module `modules/publicaciones/`, holding Vacante and Suscripcion together, as the class diagram's
package "Empresas, publicaciones y suscripciones" does; each needs the other's data.

**Step 7 — Clock.** `shared/time/fecha-argentina.ts`: `hoyArgentina(ahora = new Date()): string`
(`YYYY-MM-DD`) through `Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" })`.
*Why:* UTC would expire a vacancy at 21:00 local time (decision 12).

**Step 8 — Entity `Vacante`.** `domain/vacante.ts`, following `modules/users/domain/usuario.ts`.
Built from a row plus `hoy`; a stored Publicada or Pausada vacancy past its date hydrates as
Vencida, so no reader depends on the job having run.

| Method | From | Rule |
|--------|------|------|
| `editar(datos)` | Borrador | Decision 11; any other state is a 409, also for `PATCH` with `publicar: false` |
| `publicar(hoy, ahora)` | Borrador | Complete data; `fechaVencimiento > hoy`; sets `fechaPublicacion` |
| `pausar()` | Publicada | — |
| `reanudar(hoy)` | Pausada | `hoy <= fechaVencimiento` |
| `renovar(fecha, hoy)` | Vencida | `fecha > hoy`; keeps `fechaPublicacion` |
| `cerrar(ahora)` | Publicada, Pausada, Vencida | Sets `fechaCierre` |
| `descartarBorrador()` | Borrador | Guard only |
| `admiteRamas(hoy)` | — | Publicada and `hoy <= fechaVencimiento` |

Any other transition throws `TransicionVacanteInvalidaError`; incomplete data throws
`VacanteIncompletaError` with the field list.

**Step 9 — Entity `Suscripcion`.** `domain/suscripcion.ts`: `coincidirCon(vacante)` (at least one
common technology; modalidad and seniority only when set), `pausar()`, `activar()`,
`mismosCriterios(otra)`.

**Step 10 — Repositories.** Ports `vacante.repository.ts` and `suscripcion.repository.ts` with
Drizzle implementations and `.int.spec.ts`.

- A state change is one conditional statement,
  `UPDATE … WHERE id AND recruiter_usuario_id AND estado = <stored state>`; zero rows means 409.
  `<stored state>` is the value read from the row, which the entity keeps apart from the state it
  derives, so an expired vacancy still stored as Publicada can be renewed or closed.
  Two clicks on "Publicar" therefore publish and notify once.
- `SuscripcionRepository` runs create, edit and activate inside a transaction that first locks the
  Postulante's `usuarios` row (`FOR UPDATE`), so parallel requests cannot pass the limit of 5 or
  store a duplicate. Duplicates are looked for among active and paused subscriptions.
- `buscarCoincidentes(criterios)` and `contarPublicadas(criterios)` use the array overlap operator
  (`&&`) and count only what is currently valid.
- `registrarCoincidencias(vacanteId, suscripcionIds)` inserts with `ON CONFLICT DO NOTHING`.
  Deleting a subscription deletes its coincidences first, in the same transaction.
- Company names go through a find-or-create like `DrizzleBranchRepository.findOrCreateEmpresa`,
  kept inside this repository. `rango_salarial` is stored as "No especificado", the existing default.

**Step 11 — Use cases, job and controllers.** One class per action, each with `AppLogger`:
`ListarMisPublicaciones`, `CrearVacante`, `ActualizarVacante`, `PausarVacante`, `ReanudarVacante`,
`RenovarVacante`, `CerrarVacante`, `DescartarVacante`, `ConsultarAlcance`, `VerVacante`,
`ExpirarVacantes`, `ListarSuscripciones`, `CrearSuscripcion`, `ActualizarSuscripcion`,
`PausarSuscripcion`, `ActivarSuscripcion`, `EliminarSuscripcion`, `PrevisualizarCoincidencias`.

- `CrearVacante` and `ActualizarVacante` emit `VACANTE_PUBLICADA_EVENT { vacanteId }` only when
  they publish; `RenovarVacante` never does (RF_Core_26 rule 7).
- `CerrarVacante` with active ramas and `confirmar: false` answers 409 with `ramasActivas`.
- `ConsultarAlcance` counts distinct Postulantes and returns only the number.
- `VerVacante` answers 404 for an external vacancy, and for a Borrador that is not the caller's.
- `ExpirarVacantesJob`: `@Cron("5 0 * * *", { timeZone: "America/Argentina/Buenos_Aires" })` and once
  at boot. It persists the Vencida state that step 8 already shows.
- Errors: not found or not owned → 404; invalid transition, limit, duplicate → 409 with a `codigo`
  (`LIMITE_ALCANZADO`, `SUSCRIPCION_DUPLICADA` plus the existing `suscripcionId`, …); incomplete → 400.

### Stage C — Applications linked to published vacancies

**Step 12 — Applying.** `BranchRepository.crearDesdeVacante(userId, vacanteId, cvVersionId)` in one
transaction: lock the vacancy row `FOR UPDATE`; hydrate `Vacante` and require `admiteRamas`; require
no non-archived Application of this user for it (decision 9); require the CvVersion to be the
user's and not `archivado` (invariant 7); insert the Application (`Enviado`, today,
`recruiterUsuarioId` and `recruiterName` from the publisher, `techStack` from the vacancy, `source`
"JobBranch") and its first Hito. The recruiter's email is not copied. `PostularseUseCase` and
`PostulacionesController` (`@Controller("vacantes")`) expose it: 404, 409 or 400 as in step 11.
The rules themselves live in `Vacante.admiteRamas` and a pure `domain/postulacion.ts`; the repository
only calls them inside its transaction, a deviation from the use-case rule that the row lock requires.

**Step 13 — Keep external and published apart.** In `drizzle-branch.repository.ts`:

- `findOrCreateVacante` adds `isNull(vacantes.recruiterUsuarioId)` to its lookup. Without it, a
  hand-typed Application with the same company and title attaches to a recruiter's vacancy and
  skips every rule.
- `clone` of an Application to a published vacancy: only its owner, and only under step 12's rules
  (decision 10); it carries `recruiterUsuarioId`. External clones behave as today.

**Step 14 — Authors and privacy.** `create`, `clone`, `archive` and `addHito` store
`hitos.autor_id`. `toApplication` receives the viewer: for a viewer who is not the owner it omits
`notes` and `salary`, and the `note` and `observaciones` of Hitos whose author is null or the owner
(decision 8). `HitoCreatedEvent` gains `autorId`, `estadoAnterior`, `usuarioId`
and `recruiterUsuarioId`; `BranchArchivedEvent` gains `autorId`, `usuarioId` and `recruiterUsuarioId`.
`BranchRepository.addHito` and `archive` return those participants beside the Application, which does
not expose them. *Why here:* step 12 is the first code that gives an Application a recruiter.

**Step 15 — Daily reminders.** `FollowupRepository.findAllActiveBranches()`; `FollowupBranch` gains
`recruiterUsuarioId`. Extract the per-branch body of `GenerateRemindersUseCase` into
`domain/followup.utils.ts` so both callers share the rule. `GenerarRecordatoriosDiariosUseCase`
applies it to every active branch with `DEFAULT_FOLLOWUP_THRESHOLDS` and, for each one with
`daysSince >= warn` whose reminder is `pendiente`, emits `RECORDATORIO_PENDIENTE_EVENT { ramaId, usuarioId,
recruiterUsuarioId, lastUpdated, diasInactividad }`. `RecordatoriosJob` runs it at 08:00 Argentina
time. Opening Follow-up keeps working as today and emits nothing.

### Stage D — Notifications (CU-28, CU-29, CU-30)

**Step 16 — Domain.** `modules/notificaciones/domain/`: entity `Notificacion` with `entregar()`,
`marcarLeida(ahora)`, `marcarNoLeida()`, `archivar()`, `cancelar()` following the diagram on p. 46
(Archivada and Cancelada are final); `preferencias.ts` with `preferenciasPorDefecto(rol)` and
`resolverPreferencias(rol, filas)`, which fills any missing row with its default; ports
`NotificacionRepository`, `PreferenciaRepository`, `OrigenNotificacionRepository`
(`sigueVigente(tipoOrigen, idOrigen)`, false when the origin is gone or is a closed vacancy;
`esAccesiblePor(usuarioId, tipoOrigen, idOrigen)`; `mensajeLeido(mensajeId)`, the id coming from
`claveEvento`),
`EnviadorEmail`, `CanalTiempoReal`.

**Step 17 — Emission.** `EmitirNotificacionUseCase.execute({ tipo, claveEvento, tipoOrigen,
idOrigen, titulo, mensaje, destinatarioId })`:

1. Resolve the recipient's role and preferences. Type not offered to the role, or disabled → stop.
2. Insert as Pendiente with `ON CONFLICT DO NOTHING`; no row returned → duplicate, stop.
3. `ServicioNotificaciones.despachar(notificacion, preferencia)`.

It returns whether a notification was created. `ServicioNotificaciones` holds the strategies
(`interface EstrategiaNotificacion { entregar(n: Notificacion): Promise<boolean> }`, Strategy pattern):

- `EstrategiaInApp`, always: origin gone, or a vacancy already closed → Cancelada; otherwise
  Entregada, then `CanalTiempoReal.avisar(usuarioId, noLeidas)`. A socket failure is only logged.
- `EstrategiaEmail`, when `recibirEmail`: schedules the copy (`estado_email = Pendiente`,
  `proximo_envio_email` = now, or now + 15 minutes for MENSAJE_RECIBIDO). It never sends inline, so
  a slow mail server cannot delay the request or the in-app delivery.

`DespacharPendientesJob` (every minute, skipped while the previous run is active) finishes
notifications left Pendiente by a crash and sends due emails: success → Enviado; failure →
`intentos_email + 1` and a retry after 1, then 5 minutes; the third failure → Fallido. A
MENSAJE_RECIBIDO copy becomes Omitido when the message was read in the chat or the notification was
read or archived. None of this touches `estado`.

**Step 18 — Listeners.** One per event in `application/listeners/`; each catches and logs its errors.
Because a vacancy notifies only once, a failure there would lose its alerts for good: the
`vacante.publicada` listener calls `NotificarNuevaVacanteUseCase`, which sets
`vacantes.suscriptores_notificados_en` when it finishes, and `DespacharPendientesJob` calls it again for
any Publicada vacancy without that mark. Repeating is safe (uniqueness of `claveEvento`), and only
subscriptions created before `fecha_publicacion` are considered.

| Event | Recipients | `claveEvento` | Origin |
|-------|------------|---------------|--------|
| `vacante.publicada` | Postulantes with an active matching subscription; the subscriptions of those actually notified are recorded as coincidences | vacancy id | Vacante |
| `hito.created`, only if the status changed | The owner and the recruiter, except the author | Hito id | Rama |
| `branch.archived` | The other party | `archivada:<rama id>` | Rama |
| `recordatorio.pendiente` | The recruiter, or the owner when there is none | `<rama id>:<lastUpdated>` | Rama |
| `mensaje.enviado` | The other party | message id | Chat (`idOrigen` = rama id) |
| `persona.created` | — creates the default preferences | — | — |

`SendMessageUseCase` emits `mensaje.enviado { mensajeId, ramaId, autorId, destinatarioId }`, and
nothing when the Application has no recruiter; `ChatRepository.sendMessage` returns the recipient
for it. The notification quotes no message text. `RegisterUseCase` emits `persona.created
{ usuarioId, tipo }` after the Persona exists; `user.created` fires before it, too early to know the role.

**Step 19 — Channels.**

- `infrastructure/nodemailer-enviador-email.ts`. New variables in `env.validation.ts`: `SMTP_HOST`
  (`localhost`), `SMTP_PORT` (`1025`), `SMTP_USER` and `SMTP_PASSWORD` (optional), `SMTP_FROM`
  (`JobBranch <no-reply@jobbranch.local>`), `WEB_URL` (`http://localhost:3000`, for the link).
  Plain-text body, 10-second timeout. The address is never logged.
- `presentation/notificaciones.gateway.ts` with `@nestjs/websockets` and
  `@nestjs/platform-socket.io` (major 11). The handshake carries the JWT in `auth.token`, verified
  exactly as `JwtAuthGuard` does (`JwtService` + `ValidarSesionUseCase`) and requiring
  `notificacion.countUnread`; otherwise it disconnects. Each user joins the room `usuario:<id>`.
  Its one message is `notificaciones:cambio { noLeidas }`. It accepts no message from the client.
- `main.ts`: an `IoAdapter` subclass passing `CORS_ORIGIN`.
- `mailpit` service (`axllent/mailpit`, pinned version) in both compose files, publishing 1025 and
  8025 on `127.0.0.1` only; the root file passes `SMTP_HOST=mailpit` and `WEB_URL` to `api`. New
  script `mail:up`. `.env.test` points SMTP at a closed local port, and the e2e tier overrides
  `EnviadorEmail` with a double.

**Step 20 — Inbox and preferences.** Use cases `ListarNotificaciones`, `ContarNoLeidas`,
`AbrirNotificacion`, `MarcarNoLeida`, `MarcarTodasLeidas`, `ArchivarNotificacion`,
`VerPreferencias`, `GuardarPreferencias`, `RestablecerPreferencias`, with `NotificacionesController`
and `PreferenciasController`.

- Every query filters by `usuario_id`; somebody else's notification is a 404.
- `todas` returns Entregada and Leída; `no-leidas`, Entregada; `archivadas`, Archivada. Pendiente
  and Cancelada are never listed. Descending by `fechaEmision`, then `id`.
- `AbrirNotificacion` marks it Leída (an Archivada one stays so) and returns `accesible`. A Rama is
  accessible to its owner or recruiter while not archived; a Chat likewise; a Vacante when published
  at least once. The Sesion must also hold the destination's Accion (`branch.view`, `chat.list`,
  `vacante.view`), read from its `ContextoSeguridad`. *Rule:* RF_Core_29 rule 6, "o sin permiso".
- `GuardarPreferencias` rejects a type the role does not have, and disabling an `obligatoria` one, with 400.

### Stage E — Data operations

**Step 21 — Backup.** `drizzle-backup.service.ts`: add the four tables to the payload, export, delete
and insert lists; treat a missing table in an older backup as empty. First write
`drizzle-backup.service.int.spec.ts` with a full round trip, in a temporary `BACKUP_DIR` and a temporary
uploads folder (the service gains an `UPLOADS_DIR` override; today it always uses `apps/api/uploads`). By reading, the current restore cannot
succeed: it deletes `formularios` while `componentes` references it, inserts `componentes` before
`formularios`, and passes JSON strings where Drizzle expects `Date` and `Buffer` values. If the test
confirms it, fix the order (`modulos → formularios → componentes → persona_componentes`) and revive
timestamps and `bytea` from the column types; if it does not, only add the tables. `RUNBOOK.md`
notes that restoring a backup older than this change also restores the old grants.

**Step 22 — Seed.** `seed.ts` also deletes `mensajes`, `conversaciones`, `suscripcion_coincidencias`,
`suscripciones` and `notificaciones`, before the tables they reference. It creates a demo recruiter
(created holding the Recruiter factory's roots, as `seedAdministrador` does), one vacancy per state,
one alert of the demo Postulante and one Application between the two.

### Stage F — Web

Follow `apps/web/.agents/rules/nextjs-api-workflow.md`: service → hook → feature; see
`followup.service.ts`, `use-followups.ts`, `followup-view.tsx`. Visual reference: p. 54–56.

**Step 23 — Services, hooks and shared input.** Three services; one hook per endpoint in `hooks/`
(`use-mis-publicaciones`, `use-guardar-vacante`, `use-cambiar-estado-vacante`,
`use-descartar-vacante`, `use-alcance-vacante`, `use-vacante`, `use-postularse`, `use-suscripciones`,
`use-guardar-suscripcion`, `use-cambiar-estado-suscripcion`, `use-eliminar-suscripcion`,
`use-coincidencias`, `use-notificaciones`, `use-no-leidas`, `use-abrir-notificacion`,
`use-marcar-no-leida`, `use-marcar-todas-leidas`, `use-archivar-notificacion`, `use-preferencias`,
`use-guardar-preferencias`, `use-restablecer-preferencias`). `use-postularse` calls
`invalidateBranchDependentQueries`. `use-notificaciones-socket` (`socket.io-client`), mounted once in
the sidebar, updates the unread count and invalidates `["notificaciones"]`; it closes on sign-out.
`use-no-leidas` also refetches every 60 seconds. `tecnologias-input.tsx` is a keyboard-operable chip
selector limited to `TECNOLOGIAS`.

**Step 24 — Screens.**

| Route | Content |
|-------|---------|
| `/publicaciones` | Four counters, filter by state with counts, table grouped by state, only the actions each state allows. Closing with active ramas says how many continue and asks to confirm; discarding asks to confirm; renewing asks for a date |
| `/publicaciones/nueva`, `/publicaciones/[id]/editar` | Form, preview for Postulantes, live reach. "Guardar borrador" and "Publicar vacante"; invalid fields are marked |
| `/vacantes/[id]` | Detail; "Postularme" with a choice of non-archived CV version, only for a Postulante; "Ver mi postulación" after applying; a notice when it no longer admits applications |
| `/alertas` | "N de 5 alertas activas", list with pause, edit and delete, form with the live match count. At the limit, creation is blocked and pausing or editing offered; a duplicate offers editing the existing one |
| `/notificaciones` | Tabs Todas, No leídas and Archivadas; type filters; grouped by date; unread highlighted; archive, mark unread, mark all read. Opening navigates, or warns and stays when `accesible` is false. Empty: "No tenés notificaciones nuevas" |
| `/configuracion/notificaciones` | Types of the role with "Recibir", "En la app: Siempre" and "Email"; "Obligatorio para tu rol" locked; restore defaults; save |

Publishing, creating an alert and saving preferences each show a visible confirmation (`role="status"`);
the alert's includes how many published vacancies match.

**Step 25 — Navigation.** `permissions.config.ts`: the seven routes in `ROUTE_PERMISSIONS`; items
"Publicaciones", "Alertas", "Notificaciones" and "Configuración"; the write actions in
`ACTION_PERMISSIONS`. An item appears only with its permission, so each role sees its own. The
sidebar shows the unread badge on "Notificaciones", on every screen. "Follow-up" already uses the
`Bell` icon; it changes to `Clock`, as in the prototypes.

### Stage G — Tests and documentation

**Step 26 — Glossary, ADR and documents.**

- Terms: Vacante (updated), Vacante externa, VacanteEstado, Suscripcion, Coincidencia, Notificacion,
  PreferenciaNotificacion, ServicioNotificaciones, EstrategiaNotificacion, Tecnologia, and the events
  `vacante.publicada`, `recordatorio.pendiente`, `mensaje.enviado`, `persona.created`.
- Update invariant 1: a Borrador may have no Empresa (RF_Core_26 flow A), every other Vacante has one;
  add `Usuario (Recruiter) 1—0..* Vacante`, `Usuario (Postulante) 1—0..* Suscripcion`,
  `Usuario 1—0..* Notificacion`, `Usuario 1—0..* PreferenciaNotificacion`. Append: 16, only a Publicada, unexpired vacancy
  admits an Application, external vacancies aside; 17, a vacancy notifies its subscribers once, on
  first publication; 18, at most 5 active Suscripciones and no two with equal criteria; 19, in-app
  delivery is mandatory and an email outcome never changes a Notificacion's `estado`; 20, at most one
  Notificacion per event and recipient; 21, a recruiter never receives an Application's private notes
  or salary. Bump dates, add changelog rows, regenerate the index.
- ADR-0104: external and published vacancies share one table, told apart by `recruiter_usuario_id`.
- `docs/`: update what this plan changes, plus the statements already stale about chat and backups in
  the same sections. The user's untracked PDFs are not touched.

**Step 27 — Tests.** Besides each step's unit specs:

- Integration: conditional state change, limit of 5 and duplicates under parallel requests, array
  matching, notification uniqueness, backup round trip.
- E2E: publish → matching Postulante notified once, non-matching none, renewal none; apply → rama
  with recruiter → chat works both ways → the other party is notified; paused, expired and closed
  vacancies reject applications; a hand-typed Application never attaches to a published vacancy; the
  recruiter does not receive private fields; a user cannot read or open another user's notification;
  migration `0009` grants existing Personas once.
- Component tests for each new view, mocking the service layer.

Run `pnpm install`, `pnpm lint`, `pnpm format:check`, `pnpm check-types`, `pnpm test`, `pnpm build`,
then `pnpm --filter api test:int` and `test:e2e`.

## Architecture Decisions

- **One `vacantes` table.** An Application always references a vacancy, so a second table would need
  two nullable references and duplicate every join. The cost is a null `estado` for external rows,
  which two database checks keep consistent.
- **Two modules, not five.** `publicaciones` and `notificaciones`. Notifications depend on
  publications through an event and the subscription port, never the other way.
- **State computed on read, persisted by a job.** A stopped server cannot leave an expired vacancy open.
- **Email through the table, not a queue.** The row holds attempts and next send time, so a restart
  loses nothing and no broker is added. It assumes one API instance, like the backup job.
- **The socket carries a count, never content.** The REST API stays the only place that decides what a
  user may read.
- **One plan in stages, not an epic.** The stages share the catalog, the schema and the branches
  repository, so parallel children would conflict. Each stage leaves the unit tier green except the
  audit counts between steps 6 and 20.

## Validation Criteria

- [x] CU-26: every transition of p. 45 works and every other is rejected; publishing notifies once; renewing does not notify
- [x] CU-27: at least one technology, limit of 5, no duplicates, live match count
- [x] CU-28: preferences respected, no duplicates, 3 email attempts, an email failure leaves the in-app notification intact
- [x] CU-29: own notifications only, all actions, badge on every screen, inaccessible origin handled
- [x] CU-30: defaults at registration, mandatory type locked, restore defaults
- [x] A Postulante can apply from a notification and chat with the recruiter
- [x] Existing accounts see the new screens after signing in again
- [x] A recruiter never receives private notes or salary
- [x] 62 Acciones, 62 protected handlers
- [x] Lint, type check, build, and the unit, integration and e2e tiers pass (lint and format findings that predate this branch remain, in the chat files and `drizzle-branch.repository.ts`)
- [ ] Manual smoke test with a recruiter and a Postulante in two browsers, with an email seen in Mailpit — done instead in one browser, the recruiter publishing through the API while the Postulante watched, with the email received by a local SMTP sink; Mailpit itself was not started

### Expected evidence

- **UI:** None — the recipe forbids capturing screens on a branch that adds a migration or changes `catalogo-matriz.ts`; the manual smoke test covers them.
- **Backend:** `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/publicaciones --reporter=verbose` — vacancy transitions and subscription rules pass
- **Backend:** `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/notificaciones --reporter=verbose` — preferences, duplicates and email retries pass
- **Backend:** `pnpm --filter api exec vitest run -c vitest.config.ts src/common/guards/endpoint-permissions.audit.spec.ts --reporter=verbose` — 62 codes, 62 handlers
- **Backend:** `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches src/modules/followup --reporter=verbose` — applying, private fields and daily reminders pass
- **Database:** `vacantes`, `hitos`, `suscripciones`, `suscripcion_coincidencias`, `notificaciones`, `preferencias_notificacion`

## Open Questions

None. Step 21 also repairs the existing restore, which was not requested: without it the new tables
cannot be verified to survive one. Approving the plan includes it. Decisions 7–16 of the spec were not put to the user one by one; approving this plan approves them.
