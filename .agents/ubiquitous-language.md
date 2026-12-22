# Ubiquitous Language

> Single source of truth for current domain and technical terminology.
> Read this before changing canonical types, states, processes, or data contracts.
>
> **Last updated:** 2026-12-22
> **Canonical code:** `packages/models/src/schemas/` (Zod types), `apps/api/src/database/schema/` (Drizzle tables), `apps/api/src/modules/*/domain/` (domain classes, events, errors)
> **Budget:** notes 600 · warn 81920 · fail 102400 (bytes)

This file holds **this project's own domain vocabulary** and is **owned by the project**. It is
one of six (ADR-0016, ADR-0017, ADR-0021):

| File | Holds | Owner |
|------|-------|-------|
| `.agents/ubiquitous-language.md` | this project's domain vocabulary | the project |
| `.agents/ubiquitous-language-scaffold.md` | the harness's own vocabulary | the scaffold |
| `.agents/ubiquitous-language-invariants.md` | this project's product invariants and relationships | the project |
| `.agents/ubiquitous-language-invariants-scaffold.md` | the harness's own invariants (`S1`, `S2`, …) | the scaffold |
| `.agents/ubiquitous-language-index.md` | generated term → area pointer table | generated |
| `.agents/ubiquitous-language-changelog.md` | dated history of the family | both |

`CLAUDE.md` `@`-imports the index, both invariants files and this file; the scaffold vocabulary
is read on demand.

Domain source: the academic deliverable's latest iteration — UAI *Ingeniería de Software*,
Evaluación Final, document v8.0 of 2026-09-27 (102 pages), which consolidates iterations A–C and
adds iteration D; it is the project's source of truth. A second document also labelled v8.0
(*Trabajo de Diploma*, Evaluación Parcial 1, 106 pages) adds messaging, vacancy publication and
notifications (RF17–RF20, RF26–RF30) and does not govern. The exception is publications, alerts and
notifications (RF26–RF30), which follow the annex that
`.agents/specs/2026-12-21-publications-and-notifications.md` names. Domain model in §17.4 and §18.2, state machines in §14, detailed
design in §19, data model in §20.2. Its Spanish names (`Usuario`, `RamaAplicacion`,
`VersionPerfil`, …) are recorded below as *SPEC* names. Canonical Zod/Drizzle identifiers are
English (`application`, `cvVersion`, …) except where the source's Spanish is kept literally
(`Vacante`, `Hito`, `esPerfilSalida`, `fechaVencimiento`, …) — and in the security and identity
scope, whose classes take the spec's names (`Usuario`, `ListaUsuarios`, `nombreCompleto`;
ADR-0101).

---

## How to maintain this document

1. Describe current behavior, not release history or superseded implementations.
2. Add only terminology that clarifies naming, ownership, a data contract, or an invariant.
3. Keep definitions concise and use aliases to prevent recurring ambiguity.
4. Relationships and business-rule guards are invariants: they live in
   `.agents/ubiquitous-language-invariants.md`, cited here by number.
5. Update the date and the changelog (`.agents/ubiquitous-language-changelog.md`) when canonical
   vocabulary or an invariant changes, then regenerate the index.

---

## Glossary

### Identity and access

Who uses the system and in which role. Authentication lives in the `apps/api` `auth` module; the
role profile in `persona`.

| Term | Canonical type | Aliases to avoid | Notes |
|------|----------------|------------------|-------|
| Usuario | `Usuario` (`usuarioSchema`, `@repo/models`); domain entity `Usuario` (`modules/users/domain/`); table `usuarios` | *User* as a code identifier | SPEC `Usuario` (19.13). The account holder (`nombreCompleto`, `email`, `authProvider`, `intentosFallidos`) shared by `apps/api` and `apps/web`, able to `autenticar(password)` and `incrementarIntentos()`. It stores no role: `obtenerRol()` returns its Persona's `tipo` (invariant 2). |
| Persona | `Persona`, discriminated on `tipo` (`persona.schema.ts`); table `personas`; domain class `Persona` (`modules/persona/domain/persona.ts`) | *Usuario subtype* | The role-specific profile that **composes** a Usuario through `usuarioId` — association, not inheritance — one per Usuario (unique `usuario_id`). Its three subtypes share one table with a discriminator. `RegisterUseCase` creates it with its Usuario, except an Administrador, which only the seed creates. |
| PersonaRecruiter | `PersonaRecruiter` (`personaRecruiterSchema`, `persona.schema.ts`); domain class `Recruiter` | bare `Recruiter` / `recruiterSchema` for this subtype in `@repo/models` | The recruiter subtype of Persona (`perNombre`, `perApellido`, `fechaContratacion`, and an optional `linkedin` that only its owner edits). In `@repo/models` the bare `Recruiter` name belongs to the Recruiter contact, so the barrel (`export *`) never re-exports an ambiguous name. |
| Postulante | `Postulante` (`postulanteSchema`, `persona.schema.ts`); domain class `Postulante` | — | The job-seeker subtype of Persona, carrying `habilidadesMaster`. The role that owns CvVersions and Applications (invariant 1). |
| Administrador | `Administrador` (`administradorSchema`, `persona.schema.ts`); domain class `Administrador` | *admin role*, *superuser* | The third Persona subtype (SPEC 18.10), created only by the seed, never by registration. It holds the matrix-management group (CU-15), the administration of ListaUsuarios, the database backups, and the reassignment and reactivation of Applications, to none of which it is a party. |
| Auth payloads | `RegisterInput`, `LoginInput`, `AuthResponse`, `MeResponse` (`auth.schema.ts`) | — | Request/response shapes of registration, login and session issuance (RF14); not persisted. `MeResponse` is `GET /auth/me`'s `{ user, permisos }`, the web sidebar's current-user source. |
| Parte | `Parte` (`parteSchema`, `application.schema.ts`) | *Usuario* for this shape | An account shown inside another resource: who it is and how to reach them, nothing else (invariant 3). |
| MisDatos | `MisDatos` (`misDatosSchema`, `persona.schema.ts`); `GET`/`PATCH /personas/me` | *profile* | A Recruiter's own contact details, shaped as a RecruiterResponsable. Only the `linkedin` can change: name and email belong to the account. |
| Sesion | `Sesion` entity (SPEC 18.10); table `sesiones` | *JWT*, *token* for the session itself | A Usuario's persisted login session (`tokenJWT`, `fechaEmision`, `fechaExpiracion`): created at login and at registration (both issue a token), required to be live on every authenticated request, and the initializer of its ContextoSeguridad. The JWT is only the credential that names it (invariant 14). |
| ListaUsuarios | `ListaUsuarios` port (`modules/users/domain/`) | *UserRepository* | The «Catálogo» of Usuarios (SPEC 19.13): `agregarUsuario`, `buscarPorEmail`. A query about users goes to the catalog, never to a single Usuario. |

### Permission matrix

The RF15/CU15 hierarchical permission matrix in `apps/api/src/modules/security/`: a **Composite**
tree of persisted, shared nodes, of which each Persona holds one or more roots (invariant 12),
seeded and handed out per role by a **Factory** — the project's two mandatory design patterns.
Formulario and Modulo are associated with the tree's Acciones, not part of the tree.

| Term | Canonical type | Aliases to avoid | Notes |
|------|----------------|------------------|-------|
| ComponentePermiso | abstract class (`domain/componente-permiso.ts`) | — | The Composite component: `evaluar(codigoAccion)`, `agregar`, `remover`, `obtenerHijos`. Nodes are shared: a node has at most one parent, yet any number of Personas may hold it as a root. |
| GrupoPermisos | composite class (`domain/grupo-permisos.ts`) | *Modulo*, *Formulario* as group kinds | A node with a `descripcion` and its `hijos`, whose `evaluar` is the OR of its children by recursive traversal. Every interior node of a tree is a plain GrupoPermisos. |
| Modulo | class (`domain/modulo.ts`) | *permission group* | A module of the application (`id`, `nombre`) that owns Formularios. Not a ComponentePermiso: it sits outside the tree and grants nothing. |
| Formulario | class (`domain/formulario.ts`) | *permission group* | A form of one Modulo (`id`, `nombre`) where Acciones execute. Not a ComponentePermiso: an Accion points to its Formulario; the Formulario never contains it in the tree. |
| Accion | leaf class (`domain/accion.ts`) | — | One permitted action, identified by `codigoAccion` (e.g. `branch.create`) and executed in one Formulario; `evaluar` is an exact code match. There is exactly one per protected endpoint, and none without its endpoint, fixed by the seed: administrators group Acciones but never create them (invariant 10). |
| ContextoSeguridad | class (`domain/contexto-seguridad.ts`) | — | Holds the permission tree of a Sesion's Persona and answers for it: `cargarMatriz`, `tienePermiso`, `listarAcciones`. The Sesion initializes it; SPEC `Persona.resolverPermisos()` supplies its roots and is not the context itself. |
| MatrizPermisosFactory | interface + `PostulanteMatrizFactory`, `RecruiterMatrizFactory`, `AdministradorMatrizFactory` (`application/factories/matriz-permisos.factory.ts`) | — | One factory per role (Abstract Factory) defining that role's default roots: it seeds the shared groups when missing, and a newly registered Persona is created already holding those roots — a set of shared groups — in one transaction (invariant 12). `crear()` builds those trees in memory, for tests only — a Sesion's tree is loaded from the database. |
| PermissionMatrix | `PermissionMatrix` (`permissionMatrixSchema`, `permiso.schema.ts`) | — | The response of `GET /security/matrix`: the caller's permitted Acciones grouped by Modulo and Formulario. |

### Job search

The selection-process model: companies, postings, a Postulante's CV versions and the
applications that track each process.

| Term | Canonical type | Aliases to avoid | Notes |
|------|----------------|------------------|-------|
| Empresa | `Empresa` (`empresaSchema`, `empresa.schema.ts`); table `empresas` | — | The company behind a Vacante. |
| Vacante | `Vacante` (`vacanteSchema`, `vacante.schema.ts`); domain class `Vacante` (`modules/publicaciones/domain/`); table `vacantes` | — | A job posting that Applications apply to, published in JobBranch by the Recruiter in `recruiterUsuarioId`. Its `estado` follows the lifecycle below. Expired is computed on read, so it never waits for the daily job. The table also holds every Vacante externa (ADR-0104). |
| Vacante externa | a `vacantes` row with no `recruiter_usuario_id` and no `estado` | *vacancy* alone when the distinction matters | A posting found outside JobBranch that a Postulante typed when creating an Application. It has no lifecycle, no publishing Recruiter and no subscribers, and the domain class `Vacante` never represents it. |
| VacanteEstado | `vacanteEstadoSchema` (`vacante.schema.ts`) | — | `Borrador`, `Publicada`, `Pausada`, `Vencida`, `Cerrada`. `Cerrada` is final. `fechaVencimiento` is the last day that admits applications, in Argentina time. |
| Tecnologia | `Tecnologia` (`TECNOLOGIAS`, `tecnologia.schema.ts`) | free-text technology | One entry of the fixed catalog that Vacantes, Suscripciones and PlantillaTests share, so that every side matches by equality. A Vacante externa and a Feedback hold free text instead. |
| Suscripcion | `Suscripcion` (`suscripcionSchema`, `suscripcion.schema.ts`); domain class in `modules/publicaciones/domain/`; table `suscripciones` | *alert* as a code identifier | A Postulante's saved search, "Alerta" in the UI: at least one Tecnologia plus an optional modalidad and seniority, where null means any. `estado` is `Activa` or `Pausada`; the limits are invariant 22. |
| Coincidencia | table `suscripcion_coincidencias` | — | A Vacante that a Suscripcion notified its owner about; the source of its "vacantes notificadas" count. |
| CvVersion | `CvVersion` (`cvVersionSchema`, `cv-version.schema.ts`); table `cv_versions`; API module `cv-versions` | *Perfil* alone; *VersionPerfil* as a code identifier | SPEC `VersionPerfil`. A labeled, versioned career profile of a Postulante: `archivoCv` holds its CV file only and `cartaPresentacion` an optional text, both encrypted at rest (ADR-0102). `estado` follows the CvVersion lifecycle below. Nullable `snapshotVacanteId` names the Vacante it was snapshotted for, set by `PATCH /cv-versions/:id/snapshot-vacante`. |
| Output Profile | `esPerfilSalida` on CvVersion, with `estado` `seleccionado_salida` | — | The CvVersion a Postulante currently presents, set by `POST /cv-versions/:id/output` ("Establecer como Activo Principal"). Only a `disponible` or `seleccionado_salida` version can become one; at most one per Postulante (invariant 4). |
| CreateCvVersionRequest | `CreateCvVersionRequest` (`createCvVersionRequestSchema`, `cv-version.schema.ts`) | `CreateCvVersionInput` for the request body | The client-facing `POST /cv-versions` body, `{ name, focus, tags?, cartaPresentacion? }`; the server derives `estado`, `esPerfilSalida` and tag inheritance (BR-7). `CreateCvVersionInput` is the full persistence input. |
| Application | `Application` (`applicationSchema`, `application.schema.ts`); table `applications`; API module `branches` | *rama* alone; *RamaAplicacion* as a code identifier | SPEC `RamaAplicacion`. One selection process: a Postulante's application to a Vacante through the CvVersion used at apply time, tracked as a `timeline` of Hitos. The API calls it a *branch* (`/branches`, `branch.archived`). The Responsible Recruiter tells its two kinds apart: published (has one) and external (none). |
| ApplicationStatus | `applicationStatusSchema` (defined in `hito.schema.ts`, re-used by `application.schema.ts`) | — | `Enviado`, `Entrevista Técnica`, `RRHH`, `Oferta`, `Rechazado` — defined beside Hito to avoid a circular import. `Oferta` and `Rechazado` are terminal (`TERMINAL_STATUSES`, `hito.schema.ts`). Archiving is no status: it is the `archived` flag (invariant 9). |
| Open Application | not `archived` and `status` outside `TERMINAL_STATUSES` | *active* alone | An Application whose process still runs; otherwise it is closed. *Active* is ambiguous: the spec's `esActiva` and invariant 17 only mean not archived, so a rejected Application can be active and closed. |
| puedeGestionar | `Application.puedeGestionar` | *isOwner* | Whether the reader of an Application is the party that works on it (invariant 26). Computed for each reader, never stored. |
| CloneApplicationInput | `CloneApplicationInput` (`cloneApplicationSchema`); `POST /branches/:id/clone` | — | Where a clone goes: `publicada` with a Vacante, or `externa` with a company and a role. A branch keeps its kind, so the two never cross. |
| BranchSummary | `BranchSummary` (`branchSummarySchema`); `GET /admin/branches` | *Application* for this shape | What an Administrador reads to reassign or reactivate a branch: no notes, texts or timeline. |
| Candidato | UI word; `agregarCandidatoSchema`, `AgregarCandidatoUseCase` | *candidate* as a role or type | A Postulante seen by a Recruiter who can add them to a vacancy. |
| PostulanteConPerfil | `PostulanteConPerfil` (`postulanteConPerfilSchema`, `persona.schema.ts`) | — | What a Recruiter reads of a Postulante they can add to a vacancy: the Output Profile and no contact data. |
| PIPELINE_STAGES | constant (`hito.schema.ts`) | *transition order* | The kanban column order: `Enviado`, `RRHH`, `Entrevista Técnica`, `Oferta`, `Rechazado`. A display order, not an enforced transition sequence (see Flagged ambiguities). |
| Recruiter contact | `Recruiter` (`recruiterSchema`; typed through `recruiterContactoSchema`, `application.schema.ts`) | *PersonaRecruiter* | The recruiter's contact details embedded in an Application — `{ name, linkedin?, email? }`, persisted as `applications.recruiter_*`. Not a registered Usuario. Only an external Application shows one. |
| RecruiterResponsable | `RecruiterResponsable` (`recruiterResponsableSchema`); `Application.responsable` | *Recruiter contact* | The account of a Recruiter as others see it: a Parte plus the LinkedIn they chose to show. Null on an external branch. |
| Responsible Recruiter | `applications.recruiter_usuario_id` | *Recruiter contact*, *owner* | The registered recruiter (PersonaRecruiter) who answers for an Application (RF12): the one who published its Vacante, until an Administrador reassigns it. Null on a Vacante externa, which has none (invariant 16). Not the Recruiter contact, the text embedded in the Application. |
| Hito | `Hito` (`hitoSchema`, `hito.schema.ts`); table `hitos` | *HitoProceso* as a code identifier | SPEC `HitoProceso`. One milestone in an Application's `timeline`: its `tipo` (what happened), the Application's status once it was recorded, the execution date, its issuer (a Usuario, or SYSTEM) and the server time it was recorded, with optional `observaciones` (invariant 25). A person records only the `tipo` values of `hitoTipoRegistrableSchema`; an action appends the rest. |
| Feedback | `Feedback` (`feedbackSchema`, `feedback.schema.ts`); table `feedback` | *FeedbackPostMortem* as a code identifier | SPEC `FeedbackPostMortem` (RF04): one post-mortem of an `RRHH` or `Entrevista Técnica` Hito, with two scores from 1 to 5, strengths, weaknesses, a verdict and missing skills, dated and typed by its Hito. One per Hito and immutable. Read and written by whoever manages the branch (invariant 26); to anyone else it does not exist, save the Administrador, whose audit trail records that it was written. The three texts are encrypted (ADR-0102). |
| Message | `Message` (`messageSchema`, `chat.schema.ts`); tables `conversaciones`, `mensajes` | — | A chat message between the two parties of an Application: its Postulante and its Responsible Recruiter. An attachment is a file named by a link in `contenido` and served only to them (ADR-0103). |
| Recordatorio | `Recordatorio` (`recordatorioSchema`, `recordatorio.schema.ts`); table `recordatorios` | — | An anti-ghosting follow-up reminder on an Application (RF05/RF13); `estado` starts `pendiente`. "Hecho" moves it to `resuelto`, which silences that branch for one warning period. A row with `evaluacionId` is instead the reminder of that test's deadline, sent to the Postulante once; the follow-up ignores it. |

### Notifications

The notification center and its channels, in `apps/api/src/modules/notificaciones/`. Every event
becomes one stored Notificacion; delivery is a **Strategy** per channel.

| Term | Canonical type | Aliases to avoid | Notes |
|------|----------------|------------------|-------|
| Notificacion | `Notificacion` (`notificacionSchema`, `notificacion.schema.ts`); domain class `Notificacion`; table `notificaciones` | *Recordatorio* | One notice to one Usuario. `estado` is `Pendiente`, `Entregada`, `Leída`, `Archivada` or `Cancelada` (its origin was gone before delivery). `tipoOrigen` and `idOrigen` name what it opens. Email progress is kept apart, in `estado_email`. |
| NotificacionTipo | `notificacionTipoSchema` (`notificacion.schema.ts`) | — | `NUEVA_VACANTE`, `CAMBIO_ESTADO_RAMA`, `RECORDATORIO_SEGUIMIENTO`, `MENSAJE_RECIBIDO`, `EVALUACION_PENDIENTE`, `RESULTADO_EVALUACION`. `TIPOS_POR_ROL` says which ones each role receives. `EVALUACION_PENDIENTE` tells the Postulante of a test to take, and the Recruiter of one to correct. `RESULTADO_EVALUACION` tells the Recruiter of an expired test, and both parties of a verdict, save the person who issued it. |
| PreferenciaNotificacion | `PreferenciaNotificacion` (`preferenciaNotificacionSchema`); table `preferencias_notificacion` | — | What a Usuario wants for one NotificacionTipo: `habilitada` and `recibirEmail`. `obligatoria` marks one that cannot be turned off: the Recruiter's follow-up reminder. |
| ServicioNotificaciones | class (`application/servicio-notificaciones.ts`) | — | Dispatches a stored Notificacion through every EstrategiaNotificacion that its PreferenciaNotificacion asks for, or cancels it when its origin no longer exists. |
| EstrategiaNotificacion | interface + `EstrategiaInApp`, `EstrategiaEmail` (`application/estrategias/`) | *channel* as a class name | One delivery channel. In-app always applies and pushes only the unread count over the WebSocket; email is an additional copy, retried by a job. |

### Technical evaluations

Iteration D (RF21–RF25, SPEC 19.20): a Recruiter assigns a timed test to an Application and its
result feeds the analytics (`apps/api/src/modules/evaluaciones/`). The code takes the spec's names.

| Term | Canonical type | Aliases to avoid | Notes |
|------|----------------|------------------|-------|
| PlantillaTest | class (`domain/plantilla-test.ts`); `plantillaTestSchema` (`plantilla.schema.ts`); table `plantillas_test` | *test* alone, *evaluación* for the template | A reusable, versioned test made of Preguntas, kept in the CatalogoPlantillas. `activa` plus its publication date give the three states shown: Borrador (never published), Activa, Archivada (published, no longer active). Once assigned it is never edited, only derived into a new version (`clonarVersion`), whose publication archives the version that was active. Its `modalidad` is the mix of its Preguntas, unrelated to a Vacante's. |
| Template family | `familiaId` on `PlantillaTest` | *parent template* | Every version of one template, held together by the first version's id (invariant 33). Deriving adds a `Borrador` to it, numbered after its highest version. |
| CatalogoPlantillas | port `CatalogoPlantillas`, token `CATALOGO_PLANTILLAS` (`domain/catalogo-plantillas.repository.ts`) | *PlantillaRepository* | The «Catálogo» of PlantillaTests (SPEC 19.20): the one bank that every Recruiter shares, with no owner. A write reaches a template together with the rest of its family, locked. |
| Pregunta | abstract class + `PreguntaOpcionMultiple`, `PreguntaCodigo` (`domain/pregunta.ts`); `PreguntaIntento` (`evaluacion.schema.ts`) without the key; tables `preguntas`, `opciones_respuesta` | — | One scored item of a PlantillaTest, tagged with the Tecnologia it measures, or with none: it then counts only toward the overall score. Multiple choice corrects itself against its only correct OpcionRespuesta; code carries a language and a rubric and is never executed: an answered one needs a CorreccionManual, a blank one scores zero (invariant 19). |
| OpcionRespuesta | class (`domain/pregunta.ts`); table `opciones_respuesta` | *answer* (that is a RespuestaCandidato) | One choice of a PreguntaOpcionMultiple: its text and whether it is the correct one, which a Postulante never learns (invariant 31). |
| EvaluacionTecnica | class (`domain/evaluacion-tecnica.ts`); `Evaluacion` (`evaluacion.schema.ts`); table `evaluaciones_tecnicas` | *PlantillaTest*, *Feedback* | One assignment of a PlantillaTest to an Application: its `fechaLimite`, its single attempt and its verdict. Not the template it instantiates, and not Feedback, which is an opinion attached to a Hito. `estado` follows the lifecycle below, one class per state (State pattern). |
| RespuestaCandidato | class (`domain/respuesta-candidato.ts`); `registrarRespuestaSchema`, `respuestaGuardadaSchema`; table `respuestas_candidato` | — | The Postulante's answer to one Pregunta within an EvaluacionTecnica, saved as it is entered; an unanswered Pregunta has none. `puntajeAsignado` is its score once corrected, and `requiereRevision` marks the ones that a person scores, through a CorreccionManual. |
| CorreccionManual | class (`domain/correccion-manual.ts`); `calificarRespuestaSchema`, `Correccion` (`evaluacion.schema.ts`); table `correcciones_manuales` | *Feedback* | A Recruiter's scoring of one RespuestaCandidato to a code item against its rubric, recording the evaluator, the date and the observations, which are encrypted like a Feedback's (ADR-0102). One per answer: it can be replaced until the verdict is issued. |
| ResultadoTecnologia | class (`domain/resultado-tecnologia.ts`); `resultadoTecnologiaSchema` (`evaluacion.schema.ts`); table `resultados_tecnologia`; port `RepositorioResultados` | *SkillGap* | The score of one corrected EvaluacionTecnica for one technology, approved at the same proportion its PlantillaTest requires overall. Measured evidence: for the same Postulante and Tecnologia, the skill gap prefers it to a rejection and to a Feedback. |

### Read models

Shapes computed on read and never persisted directly.

| Term | Canonical type | Aliases to avoid | Notes |
|------|----------------|------------------|-------|
| Metrics | `ProfileRoi`, `Conversion`, `TechHeatmap`, `SkillGap`, `UserStats`, `SourceDistribution`, `AnalyticsOverview` (`metrics.schema.ts`) | *RendimientoPerfil*, *EstadisticaUsuario* as code identifiers | SPEC `RendimientoPerfil` / `EstadisticaUsuario` (RF06, RF10, RF11, RF25), computed on read over the caller's own or assigned branches, archived ones included. A ROI counts as an interview an `Entrevista Técnica` Hito or an approved evaluation, once per branch. `TechHeatmap` counts tests approved and failed apart from processes. `SkillGap` joins Feedback and rejections; each Postulante's latest test overrides them, and a failed one marks it `measured`. `AnalyticsOverview` bundles them for "Analítica". |
| FollowupItem | `FollowupItem`, `FollowupContacto`, `FollowupThresholds`, `FollowupSummary`, `FollowupListResponse` (`followup.schema.ts`) | — | The anti-ghosting row (RF05/RF12/RF13) of one active Application the caller works on (invariant 26): `daysSince` its last update, an `urgency` (`ok`, `warn`, `critical`) from the thresholds in the API's environment, and who to write to — the Postulante on a published one, the Recruiter contact on an external one. |

### Domain events

In-process events over NestJS `EventEmitter2` (`@nestjs/event-emitter`); each event constant and
its payload type live under the emitting module's `domain/events/`.

| Term | Canonical type | Aliases to avoid | Notes |
|------|----------------|------------------|-------|
| user.created | `USER_CREATED_EVENT`, payload `{ user: Usuario }` (`modules/users/domain/events/user-created.event.ts`) | — | Emitted by `RegisterUseCase` after a Usuario is persisted; consumed by `UserCreatedListener`. |
| hito.created | `HITO_CREATED_EVENT` (`modules/branches/domain/events/hito-created.event.ts`) | — | Emitted by `AddHitoUseCase` after a Hito is appended, and by `CloneBranchUseCase` and `AgregarCandidatoUseCase` with a null `estadoAnterior` (a process just started); the `notificaciones` module turns it into a `CAMBIO_ESTADO_RAMA` for the other party. |
| branch.archived | `BRANCH_ARCHIVED_EVENT` (`modules/branches/domain/events/branch-archived.event.ts`) | — | Emitted by `ArchiveBranchUseCase` after an Application is archived, naming its `Archivo` Hito; it notifies the other party like hito.created. |
| branch.reassigned | `BRANCH_REASSIGNED_EVENT` (`modules/branches/domain/events/branch-reassigned.event.ts`) | — | Emitted by `ReasignarRamaUseCase` after the responsible Recruiter changes; it notifies the new one and the Postulante, never the previous one. |
| branch.reactivated | `BRANCH_REACTIVATED_EVENT` (`modules/branches/domain/events/branch-reactivated.event.ts`) | — | Emitted by `ReactivarRamaUseCase` after an archived Application is brought back; it notifies its parties like hito.created. |
| persona.created | `PERSONA_CREATED_EVENT`, payload `{ usuarioId, tipo }` | — | Emitted by `RegisterUseCase` once the new Usuario has its Persona, so its role is known. The `notificaciones` module creates the default preferences on it. |
| vacante.publicada | `VACANTE_PUBLICADA_EVENT`, payload `{ vacanteId }` | — | Emitted on a Vacante's first publication only, never on a resume or a renewal; it notifies the matching Suscripciones (invariant 21). |
| evaluacion.asignada | `EVALUACION_ASIGNADA_EVENT`, payload `{ evaluacionId, ramaId, usuarioId, titulo, fechaLimite }` (`modules/evaluaciones/domain/events/evaluacion-asignada.event.ts`) | — | Emitted by `AsignarEvaluacionUseCase` once the EvaluacionTecnica and its Hito are stored; `notificaciones` turns it into the Postulante's `EVALUACION_PENDIENTE`. The `evaluaciones` module itself listens to hito.created and branch.archived, to cancel on a close (ADR-0106). |
| evaluacion.vencida | `EVALUACION_VENCIDA_EVENT`, payload `{ evaluacionId, ramaId, recruiterUsuarioId, postulante, titulo }` (`modules/evaluaciones/domain/events/evaluacion-vencida.event.ts`) | — | Emitted by `PonerAlDiaUseCase`, from the job or on opening the evaluation, when it becomes `Vencida`; `notificaciones` turns it into the Recruiter's `RESULTADO_EVALUACION`. |
| evaluacion.por-corregir | `EVALUACION_POR_CORREGIR_EVENT`, payload `{ evaluacionId, ramaId, recruiterUsuarioId, postulante, puesto, titulo }` (`modules/evaluaciones/domain/events/evaluacion-por-corregir.event.ts`) | — | Emitted by `PonerAlDiaUseCase` when a delivery leaves answered code to score; `notificaciones` turns it into the Recruiter's `EVALUACION_PENDIENTE`. |
| evaluacion.corregida | `EVALUACION_CORREGIDA_EVENT`, payload `{ evaluacionId, ramaId, usuarioId, recruiterUsuarioId, evaluadorId, postulante, puesto, titulo, aprobada, puntajeObtenido, puntajeMaximo }` (`modules/evaluaciones/domain/events/evaluacion-corregida.event.ts`) | — | Emitted by `PonerAlDiaUseCase` when the verdict is issued, with a null `evaluadorId` when the application issued it; `notificaciones` turns it into the `RESULTADO_EVALUACION` of each party but the evaluator, and `evaluaciones` stores its ResultadoTecnologia rows. |
| evaluacion.por-vencer | `EVALUACION_POR_VENCER_EVENT`, payload `{ evaluacionId, ramaId, usuarioId, titulo, fechaLimite }` (`modules/evaluaciones/domain/events/evaluacion-por-vencer.event.ts`) | — | Emitted by `RecordarVencimientosUseCase` for each deadline reminder it claims; `notificaciones` turns it into the Postulante's `EVALUACION_PENDIENTE`. |
| mensaje.enviado | `MENSAJE_ENVIADO_EVENT`, payload `{ mensajeId, ramaId, autorId, destinatarioId }` | — | Emitted by the `chat` module after a message is stored. It leaves the text out on purpose. |
| recordatorio.pendiente | `RECORDATORIO_PENDIENTE_EVENT`, payload `{ ramaId, usuarioId, recruiterUsuarioId, lastUpdated, diasInactividad }` | — | Emitted daily by the `followup` module for each Application past the inactivity threshold that no "Hecho" silences; `lastUpdated` identifies the period, so each one notifies once. |

---

## State machines

### CvVersion `estado` (`cvVersionEstadoSchema`)

```
[*] → borrador → (file attached + saved) → disponible
disponible ⇄ seleccionado_salida      (Output Profile; demotes the current one)
disponible | seleccionado_salida → archivado
archivado → disponible                 (unarchive)
```

Guards: invariants 4–7.

### Application `status` (`applicationStatusSchema`)

```
Enviado → Entrevista Técnica → RRHH → Oferta | Rechazado
```

Each transition is recorded as a Hito (invariant 8). `Oferta` and `Rechazado` are terminal.
Archiving (RF09) is a flag that keeps the status; its guards and the terminal ones are
invariant 9. Stage *order* is not enforced — see Flagged ambiguities.

### Vacante `estado` (`vacanteEstadoSchema`)

```
[*] → Borrador → Publicada            (complete data and a future fechaVencimiento)
Borrador → [*]                        (discarded)
Publicada ⇄ Pausada
Publicada | Pausada → Vencida         (the day after fechaVencimiento)
Vencida → Publicada                   (renewed with a new date; notifies nobody)
Publicada | Pausada | Vencida → Cerrada
```

Only a `Borrador` can be edited or discarded. Guards: invariants 17 and 21.

### EvaluacionTecnica `estado` (`evaluacionEstadoSchema`, SPEC 14.4)

```
Asignada → EnCurso → Entregada → CorreccionAutomatica → PendienteRevision → Corregida
CorreccionAutomatica → Corregida       (no code items)
Asignada → Vencida                     (fechaLimite passed, never started)
any state → Archivada                  (its Application is archived)
any unfinished state → Archivada       (its Application reaches a terminal status)
```

`EnCurso → Entregada` also happens on its own when time runs out.
`Entregada` and `CorreccionAutomatica` are crossed within one delivery and never stored. An evaluation archived before
`Corregida` is cancelled: it keeps no verdict. Guards: invariants 18–20, 31 and 32.

---

## Flagged ambiguities

- **`PIPELINE_STAGES` order vs. the documented lifecycle.** The domain lifecycle describes the
  Application flow textually as `Enviado → Entrevista Técnica → RRHH → Oferta | Rechazo`, but the kanban
  column order (`PIPELINE_STAGES` in `hito.schema.ts`) is
  `Enviado → RRHH → Entrevista Técnica → Oferta → Rechazado`. Seeded applications move through
  stages in either order (`apps/api/src/database/seed.ts`). Treat `PIPELINE_STAGES` as a
  **display/board-column order**, not an enforced transition sequence — no guard rejects an
  `Enviado → Entrevista Técnica` jump today.
