# Project documentation — JobBranch

> Academic document describing the **JobBranch** project and the design and implementation of its
> two mandatory design patterns: **Composite** and **Factory**. For the operational documentation
> (setup, commands, folder architecture), see [`README.md`](../README.md) and
> [`RUNBOOK.md`](./RUNBOOK.md).

## Contents

1. [Project overview](#1-project-overview)
2. [Technical architecture](#2-technical-architecture)
3. [The Composite pattern](#3-the-composite-pattern)
4. [The Factory pattern](#4-the-factory-pattern)
5. [How the two patterns work together (end-to-end flow)](#5-how-the-two-patterns-work-together-end-to-end-flow)
6. [Unit tests of the patterns](#6-unit-tests-of-the-patterns)
7. [References](#7-references)

---

## 1. Project overview

**JobBranch** is a platform that turns a job search into a process managed like a software
pipeline. It centralizes the traceability of applications through a **"branch"** architecture:
each selection process is a branch (`RamaAplicacion`) tied to one CV version, a company and a
vacancy.

**Value proposition:**

- Know exactly which CV version was sent to each company.
- See each process as a branch that moves forward through defined milestones (`Enviado` →
  `Entrevista Técnica` → `RRHH` → `Oferta` | `Rechazado`).
- Learn from every interview through structured post-mortem feedback.
- Fight recruiter "ghosting" with automated follow-up alerts.
- Improve over time with data: skill-gap analysis and ROI per CV version.

The project started as an academic deliverable (Parcial N2, Software Engineering, UAI): it covers
functional requirements RF01–RF16, business rules BR-1 to BR-11, use cases CU1–CU16 and the
domain's state machines. Later work added vacancy publications, alerts and notifications, and then
technical evaluations (RF21–RF25). The project's canonical domain glossary is
[`.agents/ubiquitous-language.md`](../.agents/ubiquitous-language.md).

### Functional modules

| Module | Responsibility | Requirements |
|---|---|---|
| Profile repository | Versioned CVs with their cover letter: create, edit, upload, open, archive, unarchive and choose the "Output Profile". The file and the letter are stored encrypted | RF01, RF16 |
| Branch management | Life cycle of an application: create, clone, record Hitos, archive; an `Administrador` reassigns and reactivates. Who works on a branch depends on its kind | RF02, RF03, RF07, RF08, RF09 |
| Feedback | One post-mortem per interview Hito: two scores, strengths, weaknesses, a verdict and missing skills. Written once, its texts stored encrypted | RF04 |
| Analytics | ROI per CV version, technology heatmap, conversion funnel, sources and skill gaps, over the caller's own processes or those assigned to them; corrected technical evaluations feed the ROI, the heatmap and the gaps | RF06, RF10, RF11, RF25 |
| Follow-up (anti-ghosting) | Reminders for processes without activity, listed to whoever works on each one, with e-mail templates per role | RF05, RF12, RF13 |
| Technical evaluations | A bank of versioned test templates that every `Recruiter` shares; assigning one to a published branch with a deadline; a single timed attempt; automatic correction of multiple choice and manual correction of code; the verdict and the result per technology, which feeds the analytics | RF21–RF25 (CU-21 to CU-25) |
| Publications | Life cycle of the vacancies a `Recruiter` publishes; the listing of published vacancies, applying to one and adding a candidate | RF_Core_26 (CU-26) |
| Alerts | A `Postulante`'s subscriptions to vacancies by technology, modality and seniority | RF_Core_27 (CU-27) |
| Notifications | Notification center, in-app and e-mail delivery, preferences | RF_Core_28, 29, 30 (CU-28, 29, 30) |
| Messages | Chat between the `Postulante` and the responsible `Recruiter` of a branch, with attachments | — |
| Backups | Copy, verification and restore of the database, for the `Administrador` only; an API with no screen | — |
| Authentication | Native registration and login, a JWT backed by a persisted `Sesion`, logout; the role (`postulante` or `recruiter`) is chosen at registration | RF14 |
| **Security** | **A hierarchical, persisted and shared permission matrix with one `Accion` per protected endpoint; the `Administrador` manages it** — the subject of this document | **RF15**, CU15 |

**Note — identity and actors (`Usuario`, `Persona`).** The account is the `Usuario` (table
`usuarios`: `id`, `email`, `nombreCompleto`, `authProvider`, `intentosFallidos`; the password hash
lives only in `apps/api` and no `@repo/models` type exposes it). The `Usuario` **stores no role**:
its `obtenerRol()` returns the `tipo` of its `Persona`. Each `Usuario` **composes** (`usuario_id`,
unique FK) one `Persona`, specialized by a `tipo` discriminator into three subtypes — `Recruiter`
(`perNombre`, `perApellido`, `fechaContratacion` and an optional `linkedin` that only its owner
edits), `Postulante` (`habilidadesMaster`) and `Administrador` — modeled as a Zod discriminated
union (`personaSchema` in `packages/models/src/schemas/persona.schema.ts`) and persisted in
`personas` (single table with a discriminator). The role is chosen at registration and never
changes; `Administrador` is the only subtype that **cannot** be chosen there (`registerRoleSchema`
admits only `postulante` and `recruiter`): only the seed creates it, from environment variables and
with no default password. The user catalog is `ListaUsuarios` (port
`modules/users/domain/lista-usuarios.repository.ts`, the «Catálogo» of Fig. 19.13): every query
about users (`buscarPorEmail`, `agregarUsuario`, `listar`) goes to the catalog, never to a single
`Usuario`. The `Persona` is created together with the `Usuario` at registration (module
`apps/api/src/modules/persona/`: `domain/persona.ts` with the classes
`Persona`/`Recruiter`/`Postulante`/`Administrador`, `CreatePersonaUseCase`,
`DrizzlePersonaRepository`) and is always born holding the permission roots of its role (§4). The
recruiter subtype is exported as `personaRecruiterSchema`/`PersonaRecruiter` (not
`recruiterSchema`/`Recruiter`) so that it does not collide with the `Recruiter` of
`application.schema.ts`: the contact typed into an `Application` (name, LinkedIn, e-mail), a
different object that **only an external branch shows**. See the domain glossary
(`.agents/ubiquitous-language.md`) for the full detail.

**Note — who works on a branch.** A branch is *published* when it applies to a vacancy that a
`Recruiter` published in JobBranch: it has a responsible `Recruiter`, who alone records Hitos and
Feedback on it, clones it and archives it, while its `Postulante` reads it and chats. A branch is
*external* when the `Postulante` typed the posting: it has no responsible `Recruiter`, its
`Postulante` does all of that, and its recruiter is only the contact stored in the branch. The
`Administrador` is a party to neither kind: they reassign a published branch to another
`Recruiter` and reactivate an archived one of either kind, and each of those adds a Hito to its
timeline.

**Note — session and permissions.** Every authenticated request needs a live `Sesion` (table
`sesiones`, persisted), and **every endpoint except registration, login and health** declares its
own `Accion` with `@RequiereAccion('<codigo>')`, one `Accion` per protected endpoint. How many
there are, and the endpoint → `codigoAccion` table, are in
[`apps/api/README.md`](../apps/api/README.md).

Each `CvVersion` (profile repository) may also carry an optional `snapshotVacanteId`
(`cv_versions.snapshot_vacante_id`, nullable FK → `vacantes`) naming the `Vacante` that version was
attached to when applying (`VersionPerfil → Vacante`). It coexists with the branch's
`Application.vacanteId`; neither is deprecated.

**Note — vacancies, alerts and notifications.** A published `Vacante` belongs to a `Recruiter` and
goes through the states `Borrador`, `Publicada`, `Pausada`, `Vencida` and `Cerrada`; only a
`Publicada`, unexpired one admits applications. A `Postulante` finds them in a listing filtered by
technology, modality and seniority and applies with a usable CV version, which opens a published
branch; its `Recruiter` can also add a `Postulante` who has an Output Profile as a candidate. The
vacancies a `Postulante` types to follow an external search live in the same table, with no
recruiter and no state
([ADR-0104](../.agents/adr/0104-external-and-published-vacancies-share-one-table.md)). The first
publication emits `vacante.publicada`, and the `notificaciones` module notifies, once, every
`Postulante` with a matching active `Suscripcion`. That module also listens to the changes of a
branch, the chat messages, the follow-up reminders and the technical evaluations. Each event is stored as one `Notificacion`
per recipient, and `ServicioNotificaciones` delivers it with the **Strategy** pattern:
`EstrategiaInApp`, always, and `EstrategiaEmail`, if the `PreferenciaNotificacion` asks for it. A
failed e-mail is retried and does not change the notification.

---

## 2. Technical architecture

JobBranch is a **Turborepo monorepo** (`pnpm` workspaces) with three main packages:

```
apps/
  api/            NestJS — use-case based hexagonal architecture
  web/            Next.js 16 (App Router, React 19) — consumes the API through TanStack Query
packages/
  models/         Shared Zod schemas (@repo/models) — the domain contract
```

- **`@repo/models`** is the single source of truth of the domain: each entity (`Usuario`,
  `Persona`, `Application`, `CvVersion`, …) is defined once as a Zod schema and reused both in
  `apps/api` (request and response validation) and in `apps/web` (the types of the views).
- **`apps/api`** follows a **use-case** (hexagonal) architecture: each NestJS module separates
  `domain/` (entities and pure rules), `application/` (use cases and, in the security module, the
  factories), `infrastructure/` (Drizzle/Postgres adapters) and `presentation/` (HTTP
  controllers). The modules `persona`, `users`, `auth` and `security` follow that shape for
  identity and permissions (each with the layers it needs).
- **`apps/web`** consumes the API through a `hook → service → api utility → axios` layer; it never
  reaches the database nor implements API routes of its own. It filters its menu, its action
  buttons and its routes by the `permisos` that `GET /auth/me` returns, through a static
  route/action → `codigoAccion` map (`apps/web/config/permissions.config.ts`) and the
  `usePermissions` hook. That is an interface convenience, not security: the server checks every
  request anyway.

Security is spread over four modules of `apps/api/src/modules/` plus two cross-cutting folders:

| Location | Responsibility |
|---|---|
| `modules/security/` | The Composite (`ComponentePermiso`, `GrupoPermisos`, `Accion`), the factories per role, the seed catalog (`catalogo-matriz.ts`), the matrix sync and the matrix administration (CU-15) |
| `modules/auth/` | Registration, login and logout; the `Sesion` entity and the in-memory store of the `ContextoSeguridad` of the live sessions |
| `modules/users/` | The `Usuario`, the `ListaUsuarios` catalog and the reading of users (for the `Administrador` only) |
| `modules/persona/` | The three `Persona` subtypes, their creation together with their roots, and a `Recruiter`'s own contact data |
| `shared/auth/` | `JwtService`, `JwtAuthGuard` (validates the JWT **and** the `Sesion`) and `hashToken` |
| `common/` | `PermissionsGuard`, the `@RequiereAccion` and `@ContextoActual` decorators, and the endpoint audit |

The job search itself lives in `modules/branches/`, `modules/cv-versions/`, `modules/followup/`,
`modules/analytics/` and `modules/chat/`. `modules/evaluaciones/` holds the test bank and the
evaluations, with one class per state of an `EvaluacionTecnica` (the **State** pattern, described in
[`patrones-de-diseno.md`](./patrones-de-diseno.md)). `modules/publicaciones/` gathers vacancies and alerts,
`modules/notificaciones/` the notification center, its preferences, its channels and the WebSocket
that updates the unread count, and `modules/backup/` copies and restores the database.

**Security tables** (Drizzle, `apps/api/src/database/schema/`; migrations in `apps/api/drizzle/`):

| Table | Content |
|---|---|
| `usuarios` | `id`, `email`, `nombre_completo`, `password_hash`, `auth_provider`, `intentos_fallidos` — no role column |
| `personas` | `usuario_id` (unique), `tipo` (`recruiter` \| `postulante` \| `administrador`) and the fields of each subtype, among them a recruiter's optional `linkedin` |
| `sesiones` | `usuario_id`, `token_jwt` (the SHA-256 of the JWT, not the token), `fecha_emision`, `fecha_expiracion` |
| `componentes` | One Composite node per row: `tipo` (`grupo` \| `accion`), `nombre`, `descripcion`, `codigo_accion`, `formulario_id`, `padre_id` |
| `formularios`, `modulos` | The catalog that groups the `Accion`es, **outside** the tree |
| `persona_componentes` | The roots each `Persona` holds (`persona_id`, `componente_id`) |

**Tables of the selection process:**

| Table | Content |
|---|---|
| `applications` | The branch: `usuario_id` (its Postulante), `recruiter_usuario_id` (the responsible `Recruiter`, null on an external branch), `vacante_id`, `cv_version_id`, `status`, `archived`, the Postulante's private `notes` and `salary`, and the typed recruiter contact |
| `hitos` | One milestone of a branch's timeline: `rama_id`, `tipo` (what happened), `status` (the branch's status once recorded), `date` (execution date), `days_in_stage`, `observaciones`, `autor_id` (null for SYSTEM), `registrado_en` (server time) and `fecha_recordatorio_follow_up` |
| `feedback` | One post-mortem per Hito (`hito_id` unique): `fecha_entrevista`, `tipo_entrevista`, `score_tecnico`, `score_cultura`, `fortalezas`, `debilidades`, `veredicto` and `habilidades_faltantes` |
| `cv_versions` | `usuario_id`, `name`, `focus`, `tags`, `estado`, `es_perfil_salida`, the CV file (`archivo_cv`, `archivo_nombre`, `archivo_tipo`, `tamanio_bytes`), `carta_presentacion` and `snapshot_vacante_id` |

The **security** module (`apps/api/src/modules/security/`) is the one that implements the two
mandatory design patterns of the project and applies requirement **RF15** ("hierarchical permission
matrix") together with use case **CU15**: the `Sesion` initializes its `ContextoSeguridad` when it
starts (the Composite tree of its `Persona`) and the `Administrador` manages the matrix.

### 2.1 Encryption of CVs, Feedback and corrections

The API encrypts a CV file, its cover letter, the free text of a Feedback (strengths,
weaknesses and verdict) and the observations of a `CorreccionManual` before writing them, with AES-256-GCM
(`apps/api/src/shared/crypto/cipher.ts`) and a 32-byte key read from `ENCRYPTION_KEY`, which has no
default: the API does not start without it. Each value carries its own random initialization
vector and authentication tag, so a value that was altered, or written with another key, fails to
decrypt. The Drizzle repositories encrypt and decrypt, and who may read a value is still decided by
the matrix and the use case: a CV file is opened by the `Postulante` who owns it (`cv.viewFile`)
and by the responsible `Recruiter` of a branch that used it (`branch.viewCv`).

The application encrypts, rather than the database or the disk, so that the data stays unreadable
in a database dump and in the project's own JSON backups
([ADR-0102](../.agents/adr/0102-cv-and-feedback-are-encrypted-by-the-application.md)). Three
consequences follow: losing the key loses the data, backups included; the scores and missing skills
of a Feedback stay in clear, because analytics reads them, and so do the answers and scores of an
evaluation; and an encrypted column cannot be searched or filtered in SQL.

---

## 3. The Composite pattern

### 3.1 Intent

The **Composite** pattern treats individual objects (leaves) and compositions of objects (groups)
**uniformly**, through a common interface. JobBranch uses it to model the **permission matrix** as
a hierarchical tree: a permission is either a **concrete action** (leaf) or a **group of
permissions** that in turn contains other actions or subgroups (composite). Both are evaluated the
same way: "does this component grant action `X`?".

This maps directly onto the specification's class diagram (Fig. 19.13): `ComponentePermiso` →
`GrupoPermisos` (composite) / `Accion` (leaf), traversed by the `evaluar()` method. Three design
decisions set this implementation apart:

- **The tree is persisted and its nodes are shared.** A node has at most one parent (`contiene`),
  but any number of `Persona`s may hold it as a root: the "Cuenta" group, for instance, is a root
  of all three roles. There is no copy of each group per `Persona`.
- **Each `Persona` holds one or more roots** (`Persona *—1..* ComponentePermiso`), never none.
- **`Modulo` and `Formulario` are not nodes of the tree.** They are associated classes that group
  the `Accion`es: an `Accion` runs in a `Formulario`, and a `Formulario` belongs to a `Modulo`
  (`Accion *—1 Formulario *—1 Modulo`). They are not evaluated and grant nothing: they group the
  matrix in `GET /security/matrix` and on the `Administrador`'s screen. The tree is made only of
  `GrupoPermisos` (interior nodes) and `Accion` (leaves).

### 3.2 Class diagram

```
              ComponentePermiso (abstract)
              ├─ id: string
              ├─ nombre: string
              ├─ evaluar(codigoAccion): boolean       [abstract]
              ├─ obtenerHijos(): ComponentePermiso[]  [abstract]
              ├─ agregar(hijo): void                  [throws by default]
              └─ remover(hijo): void                  [throws by default]
                        △
            ┌───────────┴────────────┐
            │                        │
      GrupoPermisos              Accion
        (Composite)               (Leaf)
    - descripcion: string|null  - codigoAccion: string
    - hijos: ComponentePermiso[]- formularioId: string
    + evaluar(codigo) →         + evaluar(codigo) →
      OR of evaluar() over        codigo === this.codigoAccion
      every child (recursive)   + obtenerHijos() → []
    + obtenerHijos() → hijos    + agregar()/remover() → inherit
    + agregar(h) → push           the base class throw
    + remover(h) → removes the
      child with the same id
```

Outside the tree, associated with the `Accion`es:

```
   Accion ── runs in ──▶ Formulario ── belongs to ──▶ Modulo
          *            1            *               1
```

Relations with the rest of the model:

```
   GrupoPermisos 0..1 ── contains ──▶ 0..* ComponentePermiso   (one parent at most)
   Persona       *    ── roots    ──▶ 1..* ComponentePermiso   (table persona_componentes)
```

Because `GrupoPermisos.evaluar` delegates to each child without knowing whether it is another group
or a leaf, the whole tree is traversed with **a single polymorphic method** (`evaluar`), and no
node needs to know how deep it sits — the essence of the Composite pattern.

### 3.3 Persistence

Each Composite node is a row of `componentes`; `padre_id` (a self-reference) is the `contiene`
association, and a `CHECK` constraint guarantees that a `grupo` carries no `codigo_accion` nor
`formulario_id` and that an `accion` carries both. The roots of each `Persona` are in
`persona_componentes` (composite primary key), which is the association
`Persona *—1..* ComponentePermiso`. `modulos` and `formularios` hold the grouping catalog with
**fixed identifiers** (those of `catalogo-matriz.ts`), which is how the sync recognizes a row it
already wrote.

`ComponentePermisoRepository.findArbolByPersona(personaId)` (the `findArbolByPersona` of
Fig. 19.14) loads the roots of the `Persona` with their whole subtree: the matrix is small, so it
reads all of it at once instead of walking the tree level by level, links each node to its parent
with `agregar` and returns the roots the `Persona` holds, sorted by name.

The specification draws `Persona.resolverPermisos()` returning **one** `ComponentePermiso`, but a
`Persona` holds several roots. `ResolverPermisosUseCase` solves it by returning a **transient**
`GrupoPermisos` (never persisted) that wraps the roots, so `resolverPermisos()` and
`cargarMatriz(componente)` keep their literal signatures. A `Usuario` without a `Persona` yields an
empty group, which denies everything.

### 3.4 Implementation

> The code snippets in this document omit the comments of the source; the rest is literal.

**Base component — `apps/api/src/modules/security/domain/componente-permiso.ts`**

```ts
export abstract class ComponentePermiso {
  constructor(
    public readonly id: string,
    public readonly nombre: string,
  ) {}

  abstract evaluar(codigoAccion: string): boolean;

  abstract obtenerHijos(): ComponentePermiso[];

  agregar(_hijo: ComponentePermiso): void {
    throw new Error(`${this.nombre} no admite hijos`);
  }

  remover(_hijo: ComponentePermiso): void {
    throw new Error(`${this.nombre} no admite hijos`);
  }
}
```

The abstract class defines the common contract. `agregar` and `remover` have a default
implementation that **throws**, so a leaf (`Accion`) does not have to override them to refuse
children; only the composite (`GrupoPermisos`) redefines them.

**Leaf — `apps/api/src/modules/security/domain/accion.ts`**

```ts
export class Accion extends ComponentePermiso {
  constructor(
    id: string,
    nombre: string,
    public readonly codigoAccion: string,
    public readonly formularioId: string,
  ) {
    super(id, nombre);
  }

  evaluar(codigoAccion: string): boolean {
    return codigoAccion === this.codigoAccion;
  }

  obtenerHijos(): ComponentePermiso[] {
    return [];
  }
}
```

An `Accion` is one atomic permission, identified by its `codigoAccion` (e.g. `branch.create`,
`cv.upload`, `security.viewMatrix`) and run in one `Formulario`. `evaluar()` simply compares the
requested code with its own; it has no children.

**Composite — `apps/api/src/modules/security/domain/grupo-permisos.ts`**

```ts
export class GrupoPermisos extends ComponentePermiso {
  private readonly hijos: ComponentePermiso[] = [];

  constructor(
    id: string,
    nombre: string,
    public readonly descripcion: string | null = null,
  ) {
    super(id, nombre);
  }

  evaluar(codigoAccion: string): boolean {
    return this.hijos.some((hijo) => hijo.evaluar(codigoAccion));
  }

  obtenerHijos(): ComponentePermiso[] {
    return this.hijos;
  }

  agregar(hijo: ComponentePermiso): void {
    this.hijos.push(hijo);
  }

  remover(hijo: ComponentePermiso): void {
    const index = this.hijos.findIndex((actual) => actual.id === hijo.id);

    if (index >= 0) {
      this.hijos.splice(index, 1);
    }
  }
}
```

This is the heart of the pattern: `evaluar()` delegates recursively to each child through
`Array.some`, whether that child is another `GrupoPermisos` (a subgroup) or an `Accion` (a leaf).
That is the key property of Composite: **the root node does not need to know the depth or the shape
of the tree** to answer "do I have permission `X`?" — each level delegates to the next until a leaf
is reached.

**Associated classes, outside the tree — `.../domain/modulo.ts` and `.../domain/formulario.ts`**

```ts
// apps/api/src/modules/security/domain/modulo.ts
export class Modulo {
  constructor(
    public readonly id: string,
    public readonly nombre: string,
  ) {}
}
```

```ts
// apps/api/src/modules/security/domain/formulario.ts
export class Formulario {
  constructor(
    public readonly id: string,
    public readonly nombre: string,
    public readonly moduloId: string,
  ) {}
}
```

`Modulo` and `Formulario` **do not extend** `ComponentePermiso`: they have no `evaluar` and no
children. A `Formulario` knows its `Modulo` (`moduloId`) and each `Accion` knows its `Formulario`
(`formularioId`); the grouping only serves to present the matrix.

**Client of the tree — `apps/api/src/modules/security/domain/contexto-seguridad.ts`**

```ts
export class ContextoSeguridad {
  private root: ComponentePermiso;

  constructor(root: ComponentePermiso) {
    this.root = root;
  }

  cargarMatriz(componente: ComponentePermiso): void {
    this.root = componente;
  }

  tienePermiso(codigoAccion: string): boolean {
    return this.root.evaluar(codigoAccion);
  }

  listarAcciones(): string[] {
    return [...new Set(this.flatten(this.root))];
  }

  private flatten(componente: ComponentePermiso): string[] {
    if (componente instanceof Accion) {
      return [componente.codigoAccion];
    }

    return componente.obtenerHijos().flatMap((hijo) => this.flatten(hijo));
  }
}
```

`ContextoSeguridad` is the object a guard or a use case asks: it wraps the root of the tree
(`ComponentePermiso`) and exposes two operations:

- `tienePermiso(codigo)` — delegates to `root.evaluar(codigo)`, starting the Composite's recursion.
- `listarAcciones()` — flattens the whole tree into a list of action codes, **without repetitions**
  (one group may be reachable through several roots). `GET /auth/me` uses it to return the
  session's `permisos`.

**Resolving the roots — `.../application/use-cases/resolver-permisos.use-case.ts`**

```ts
async execute(usuarioId: string): Promise<ComponentePermiso> {
  this.logger.debug(`Resolving permission tree for usuarioId=${usuarioId}`);

  const persona = await this.personaRepository.findByUsuarioId(usuarioId);

  if (!persona) {
    this.logger.warn(`Usuario without Persona, every permission denied usuarioId=${usuarioId}`);

    return new GrupoPermisos(`usuario:${usuarioId}`, "Sin Persona");
  }

  const raices = await this.componenteRepository.findArbolByPersona(persona.id);
  const arbol = new GrupoPermisos(`persona:${persona.id}`, "Raíces de la Persona");

  for (const raiz of raices) {
    arbol.agregar(raiz);
  }

  return arbol;
}
```

This is the transient group of §3.3: the `Sesion` receives it and hands it to its
`ContextoSeguridad` (§5).

### 3.5 Example tree (default roots of the `postulante`)

The following tree is the one `PostulanteMatrizFactory.crear()` (§4) builds from
`catalogo-matriz.ts`; the tree loaded from the database has the same content, sorted by name. The
"Pipeline" group has no `Accion`es of its own: they hang from its six subgroups.

```
GrupoPermisos "Raíces de la Persona"        ← transient: what resolverPermisos() returns
├── GrupoPermisos "Cuenta"
│   ├── Accion "auth.me"
│   ├── Accion "auth.logout"
│   └── Accion "security.viewMatrix"
├── GrupoPermisos "Perfiles CV"
│   ├── Accion "cv.list"
│   ├── Accion "cv.create"
│   ├── Accion "cv.upload"
│   ├── Accion "cv.setOutput"
│   ├── Accion "cv.setSnapshotVacante"
│   ├── Accion "cv.archive"
│   ├── Accion "cv.update"
│   ├── Accion "cv.unarchive"
│   └── Accion "cv.viewFile"
├── GrupoPermisos "Analítica"
│   └── Accion "analytics.overview"
├── GrupoPermisos "Pipeline"
│   ├── GrupoPermisos "Tablero"
│   │   ├── Accion "branch.list"
│   │   └── Accion "branch.view"
│   ├── GrupoPermisos "Crear rama"
│   │   └── Accion "branch.create"
│   ├── GrupoPermisos "Clonar rama"
│   │   └── Accion "branch.clone"
│   ├── GrupoPermisos "Hitos y feedback"
│   │   ├── Accion "branch.addHito"
│   │   ├── Accion "branch.addFeedback"
│   │   └── Accion "branch.viewFeedback"
│   ├── GrupoPermisos "Archivar rama"
│   │   └── Accion "branch.archive"
│   └── GrupoPermisos "Mensajes"
│       ├── Accion "chat.list"
│       ├── Accion "chat.send"
│       └── Accion "chat.viewAttachment"
├── GrupoPermisos "Seguimiento"
│   ├── Accion "followup.list"
│   └── Accion "followup.resolve"
├── GrupoPermisos "Consulta de vacantes"
│   └── Accion "vacante.view"
├── GrupoPermisos "Postulación"
│   ├── Accion "vacante.list"
│   └── Accion "vacante.apply"
├── GrupoPermisos "Alertas"
│   └── the seven "suscripcion.*" Acciones
└── GrupoPermisos "Notificaciones"
    ├── the six "notificacion.*" Acciones
    └── the three "preferencia.*" Acciones
```

`contexto.tienePermiso("cv.upload")` walks: the transient group → evaluates each root → the
"Perfiles CV" group evaluates its leaves → `Accion("cv.upload").evaluar("cv.upload")` → `true`. The
recursion stops at the first leaf that matches (`Array.some`). For
`tienePermiso("security.createGroup")` no leaf matches and the result is `false`: only the
`Administrador` holds that code.

**The result does not depend on the shape of the tree.** Both `tienePermiso` and `listarAcciones`
are independent of depth by construction: `GrupoPermisos.evaluar` is a recursive OR over
`obtenerHijos()`, however many levels of composites come before a leaf. That is exactly the
guarantee Composite offers: the client (`ContextoSeguridad`) never needed to know the shape of the
tree, so the `Administrador` can reorganize the groups without touching the code.

### 3.6 Matrix administration (CU-15)

The `Administrador` changes the matrix on the administration screen of `apps/web`, which consumes
the `/security/*` endpoints (`security.viewCatalog`, `security.listGroups`,
`security.createGroup`, `security.updateGroup`, `security.deleteGroup`, `security.listPersonas`,
`security.assignRoot`, `security.removeRoot`). They can:

- create, edit and delete `GrupoPermisos`, built from existing `Accion`es and groups;
- assign or remove roots of a `Persona`, **never the last one** (`UltimaRaizError`).

`Accion`es, `Formulario`s and `Modulo`s are seed data: each `Accion` is tied to an endpoint in the
code, so one created at run time would protect nothing. The use cases apply the integrity rules:
since a node has a single parent, placing it in a group takes it out of the previous one; a group
cannot end up inside itself or a descendant (`CicloEnMatrizError`); deleting a group moves its
children under the group's parent, and is refused while any `Persona` holds it as a root
(`GrupoEnUsoComoRaizError`). **A change takes effect from the next login** of each `Persona` — it
does not touch any `Sesion` already started (§5).

---

## 4. The Factory pattern

### 4.1 Intent

The **Factory** pattern (more precisely, an **Abstract Factory** with one concrete factory per role)
encapsulates the definition of the **default** Composite tree of each role, so that client code
never builds `GrupoPermisos`/`Accion` by hand nor decides which roots a `Persona` receives: it just
asks for "the roots of role `X`".

With the matrix persisted (§3.3), the factory no longer builds, at each session, the tree that is
evaluated — that tree is **loaded from the database**. It has another, real job:

1. **Define** the default roots of the role (`raicesPorDefecto`).
2. **Seed** the shared groups of those roots when they are missing (`sembrar`).
3. **Hand** those roots to a `Persona` (`otorgarRaices`, and the creation of a new `Persona` with
   its roots).

This backs CU15: the matrix the `Administrador` manages starts from a coherent state per role, and
each `Persona` is born with the roots of its role. The specification draws no factory, so this
contradicts none of its figures.

### 4.2 Implementation

**Factory interface — `apps/api/src/modules/security/application/factories/matriz-permisos.factory.ts`**

```ts
export interface MatrizPermisosFactory {
  readonly tipo: PersonaTipo;
  raicesPorDefecto(): readonly string[];
  crear(): ComponentePermiso[];
  sembrar(): Promise<void>;
  otorgarRaices(personaId: string): Promise<void>;
}

export type MatrizPermisosFactories = Record<PersonaTipo, MatrizPermisosFactory>;
```

- `raicesPorDefecto()` — the identifiers of the shared groups that are the roots of the role (see
  `catalogo-matriz.ts`).
- `crear()` — builds the default trees of the role in memory. It documents and tests the grants of
  each role; **nothing is persisted from here** and no tree of a `Sesion` comes out of it.
- `sembrar()` — inserts into the database the default groups of the role (and their subgroups)
  that are missing; it never changes an existing group, because an `Administrador` may have edited
  it.
- `otorgarRaices(personaId)` — assigns the roots of the role to an existing `Persona`, ignoring the
  ones it already holds.

**Common base and concrete factories — one per role.** The three share the mechanics; each only
declares its roots:

```ts
abstract class MatrizPermisosFactoryBase implements MatrizPermisosFactory {
  abstract readonly tipo: PersonaTipo;

  constructor(private readonly repository: ComponentePermisoRepository) {}

  abstract raicesPorDefecto(): readonly string[];

  crear(): ComponentePermiso[] {
    return this.raicesPorDefecto().map((id) => this.construirGrupo(grupoPorId(id)));
  }

  async sembrar(): Promise<void> {
    const grupos = this.raicesPorDefecto().flatMap((id) => conDescendientes(grupoPorId(id)));

    await this.repository.asegurarGrupos(grupos);
  }

  async otorgarRaices(personaId: string): Promise<void> {
    await this.repository.asignarRaices(personaId, this.raicesPorDefecto());
  }

  private construirGrupo(definicion: GrupoDefinicion): GrupoPermisos {
    const grupo = new GrupoPermisos(definicion.id, definicion.nombre, definicion.descripcion);

    for (const subgrupo of subgruposDe(definicion)) {
      grupo.agregar(this.construirGrupo(subgrupo));
    }

    for (const accion of accionesPorDefectoDe(definicion)) {
      grupo.agregar(new Accion(accion.codigoAccion, accion.nombre, accion.codigoAccion, accion.formularioId));
    }

    return grupo;
  }
}

export class PostulanteMatrizFactory extends MatrizPermisosFactoryBase {
  readonly tipo = "postulante";

  raicesPorDefecto(): readonly string[] {
    return [
      GRUPOS.CUENTA.id,
      GRUPOS.PERFILES.id,
      GRUPOS.ANALITICA.id,
      GRUPOS.PIPELINE.id,
      GRUPOS.SEGUIMIENTO.id,
      GRUPOS.CONSULTA_VACANTES.id,
      GRUPOS.POSTULACION.id,
      GRUPOS.ALERTAS.id,
      GRUPOS.NOTIFICACIONES.id,
    ];
  }
}

export class RecruiterMatrizFactory extends MatrizPermisosFactoryBase {
  readonly tipo = "recruiter";

  raicesPorDefecto(): readonly string[] {
    return [
      GRUPOS.CUENTA.id,
      GRUPOS.PIPELINE.id,
      GRUPOS.SEGUIMIENTO.id,
      GRUPOS.ANALITICA.id,
      GRUPOS.PUBLICACIONES.id,
      GRUPOS.CONSULTA_VACANTES.id,
      GRUPOS.NOTIFICACIONES.id,
      GRUPOS.CONTACTO.id,
    ];
  }
}

export class AdministradorMatrizFactory extends MatrizPermisosFactoryBase {
  readonly tipo = "administrador";

  raicesPorDefecto(): readonly string[] {
    return [GRUPOS.CUENTA.id, GRUPOS.ADMIN_PERMISOS.id, GRUPOS.ADMIN_USUARIOS.id, GRUPOS.ADMIN_RESPALDOS.id, GRUPOS.ADMIN_RAMAS.id];
  }
}
```

| Role | Default roots (shared groups of `catalogo-matriz.ts`) |
|---|---|
| `postulante` | Cuenta, Perfiles CV, Analítica, Pipeline, Seguimiento, Consulta de vacantes, Postulación, Alertas, Notificaciones |
| `recruiter` | Cuenta, Pipeline, Seguimiento, Analítica, Publicaciones, Consulta de vacantes, Notificaciones, Datos de contacto |
| `administrador` | Cuenta, Administración de permisos, Administración de usuarios, Administración de respaldos, Administración de ramas |

The groups are **shared**: "Cuenta" is a root of the three roles, and "Pipeline", "Seguimiento",
"Analítica", "Consulta de vacantes" and "Notificaciones" of two. `Postulante` and `Recruiter` both
hold "Pipeline" and "Seguimiento": the `Recruiter` is the specification's actor for them (CU-02,
06, 07, 08, 09 and 13) and works on the branches assigned to them, while the `Postulante` needs the
same actions on their external branches. The matrix decides *which action*; *on which branch* is
decided by the use case, so a `Postulante` who holds `branch.addHito` can add a Hito to an external
branch and gets a 404 on a published one.

**Selector (Abstract Factory):**

```ts
export function crearFactories(repository: ComponentePermisoRepository): MatrizPermisosFactories {
  return {
    postulante: new PostulanteMatrizFactory(repository),
    recruiter: new RecruiterMatrizFactory(repository),
    administrador: new AdministradorMatrizFactory(repository),
  };
}
```

`MatrizPermisosFactories` (a `Record<PersonaTipo, MatrizPermisosFactory>`, injected with the
`MATRIZ_PERMISOS_FACTORIES` token) is the single point where the role (`PersonaTipo`, a value of
`@repo/models`) becomes the concrete factory: `factories[tipo]`. Adding a role would take a new
factory and one entry in this `Record`; no consumer (use case, seed) has to change — the central
benefit of the pattern: **it decouples the definition of each role's permissions from their use**.
The factories are plain classes (not `@Injectable`) so that the seed script can build them too.

### 4.3 Who uses the factories

**Seed catalog — `.../domain/catalogo-matriz.ts`.** Pure data defining 10 `Modulo`s (Cuenta,
Pipeline, Perfiles CV, Analítica, Seguimiento, Publicaciones, Alertas, Notificaciones,
Administración, Evaluaciones y tests), 29 `Formulario`s, 24 default groups and the `Accion`es (§1 says where their number is). Each `Accion` names its
`Formulario`, the group it is first seeded under (`grupoPorDefecto`) and the use cases it traces to
(`cu`). Seven `Accion`es have an empty `cu`, because the specification has no use case for them:
`chat.list`, `chat.send`, `chat.viewAttachment`, `backup.list`, `backup.create`, `backup.verify`
and `backup.restore`. The identifiers are permanent: that is how the sync recognizes what it
already wrote.

```ts
export interface GrupoDefinicion {
  id: string;
  nombre: string;
  descripcion: string;
  padreId: string | null;
}

export interface AccionDefinicion {
  codigoAccion: string;
  nombre: string;
  formularioId: string;
  grupoPorDefecto: string;
  cu: readonly CasoDeUso[];
}
```

**Creating a `Persona`.** `RegisterUseCase` takes `this.factories[input.role].raicesPorDefecto()`
and creates the `Persona` with `CreatePersonaUseCase.execute(input, raices)`, which persists it
together with its roots in one transaction: a `Persona` never exists without roots (with an empty
list it throws `PersonaWithoutRootsError`).

**Sync when the API boots.** `SecurityModule.onApplicationBootstrap` runs
`SincronizarMatrizUseCase`, which brings the database up to date with the catalog; it is
idempotent. Its steps (`execute`, summary):

```ts
await this.componenteRepository.sincronizarModulosYFormularios(MODULOS, FORMULARIOS);

for (const factory of Object.values(this.factories)) {
  await factory.sembrar();
}

await this.componenteRepository.sincronizarAcciones(ACCIONES);

const personasSinRaices = await this.componenteRepository.listarPersonasSinRaices();

for (const { personaId, tipo } of personasSinRaices) {
  await this.factories[tipo].otorgarRaices(personaId);
}
```

The last step is a safety net (rows written before the matrix existed, or by hand): it is not the
usual way a `Persona` receives its roots. A default root added to a role later reaches the existing
`Persona`s through a data migration that runs once (`0009`, `0013`, `0018` and `0022` in
`apps/api/drizzle/`), so a
grant an `Administrador` removes afterwards stays removed. The sync refreshes the `nombre` and the
`Formulario` of existing `Accion`es, but **never their parent group** — a change made by the
`Administrador` survives a restart.

**Seed.** `pnpm --filter api db:seed` runs the same sync and then creates the demo accounts — two
`Postulante`s and two `Recruiter`s — and, only if `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set, the
first `Administrador`, each with the default roots of its factory. There is no default password for
the `Administrador` (see [`RUNBOOK.md`](./RUNBOOK.md)).

---

## 5. How the two patterns work together (end-to-end flow)

```
1. HTTP client: POST /auth/login { email, password }
                          │
2. LoginUseCase: ListaUsuarios.buscarPorEmail → usuario.autenticar(password)
   (on failure: usuario.incrementarIntentos() and a 401 with a single message)
   usuario.obtenerRol() → the `tipo` of its Persona
                          │
3. IniciarSesionUseCase (used by login and by registration):
   · signs the JWT { sub: usuarioId, role }
   · ResolverPermisosUseCase → loads the Persona's roots            ◄── Composite
     (persisted matrix, §3.3) into a transient GrupoPermisos
   · creates the Sesion (persisted) with SHA-256(token) and the JWT's expiry
   · sesion.inicializarContextoSeguridad(raiz) → ContextoSeguridad
   · ContextosSesionStore.guardar(sesion.id, contexto, fechaExpiracion)
   → returns the token
                          │
4. On every later request, e.g. GET /security/matrix with Bearer <token>:
   JwtAuthGuard: verifies the JWT and calls ValidarSesionUseCase, which looks
   the Sesion up by SHA-256(token) in the database, requires it to be live and
   retrieves its ContextoSeguridad; it attaches user, sesionId and
   contextoSeguridad to the request (otherwise, 401)
                          │
5. PermissionsGuard (apps/api/src/common/guards/permissions.guard.ts)
   reads the handler's @RequiereAccion('security.viewMatrix') metadata
   and calls contextoSeguridad.tienePermiso('security.viewMatrix')
   → walks the Composite tree (GrupoPermisos → … → Accion)          ◄── Composite
   → true/false
                          │
6. If false → ForbiddenException (403). If true → the controller runs
   (which data it acts on is decided by the use case, not by the matrix).
                          │
7. POST /auth/logout (@RequiereAccion('auth.logout')): CerrarSesionUseCase
   moves the Sesion's expiry to "now" — the row is not deleted — and discards
   its ContextoSeguridad; the same token no longer authenticates.
```

The **matrix decides which action**; the **use case decides on which data**: ownership (a
`Postulante`'s own CV versions and branches, the branches assigned to a `Recruiter`) is applied by
each use case, never by the Composite. And permissions are resolved **once, when the `Sesion`
starts**: its `ContextoSeguridad` lives as long as it does, and a change of permissions applies from
the next login. The `Factory` takes part before this flow: it defines and hands over the roots the
`Persona` was created with (§4.3).

**The `Sesion` — `apps/api/src/modules/auth/domain/sesion.ts` (summary):**

```ts
export class Sesion {
  private contexto: ContextoSeguridad | null = null;

  constructor(
    public readonly id: string,
    public readonly usuarioId: string,
    public readonly tokenJWT: string,
    public readonly fechaEmision: Date,
    private expiracion: Date,
  ) {}

  estaVigente(ahora: Date = new Date()): boolean {
    return this.expiracion.getTime() > ahora.getTime();
  }

  cerrar(ahora: Date = new Date()): void {
    if (this.estaVigente(ahora)) {
      this.expiracion = ahora;
    }
  }

  inicializarContextoSeguridad(raiz: ComponentePermiso): ContextoSeguridad {
    if (this.contexto) {
      throw new Error(`ContextoSeguridad already initialized sesionId=${this.id}`);
    }

    this.contexto = new ContextoSeguridad(raiz);

    return this.contexto;
  }
}
```

`tokenJWT` holds the **SHA-256** of the JWT (`hashToken`), never the token: a leak of the database
exposes no live session. A `Sesion` ends by expiry, never by deletion. Initializing the context
twice is refused so that permissions are not resolved again in the middle of the session.

**Validating the `Sesion` on every request — `.../use-cases/validar-sesion.use-case.ts` (summary):**

```ts
async execute(token: string): Promise<SesionVigente | null> {
  const sesion = await this.sesiones.buscarPorToken(hashToken(token));

  if (!sesion?.estaVigente()) {
    return null;
  }

  const contexto = this.contextos.obtener(sesion.id);

  if (!contexto) {
    this.logger.warn(`Sesion has no ContextoSeguridad in this process, ending it id=${sesion.id}`);
    sesion.cerrar();
    await this.sesiones.guardar(sesion);

    return null;
  }

  return { sesionId: sesion.id, contexto };
}
```

The `ContextoSeguridad` of the live sessions are kept **in memory** (`ContextosSesionStore`) and
the design assumes **a single instance of the API**. A process that restarts loses those contexts
and cannot rebuild them without resolving permissions in the middle of a session; so each `Sesion`
without a context is closed and the user signs in again.

**Decorators and guards:**

```ts
// apps/api/src/common/decorators/requiere-accion.decorator.ts
export const REQUIERE_ACCION_KEY = "requiereAccion";

export const RequiereAccion = (codigoAccion: string) => SetMetadata(REQUIERE_ACCION_KEY, codigoAccion);
```

```ts
// apps/api/src/common/guards/permissions.guard.ts
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const codigoAccion = this.reflector.getAllAndOverride<string | undefined>(REQUIERE_ACCION_KEY, [context.getHandler(), context.getClass()]);

    if (!codigoAccion) {
      return true;
    }

    const { contextoSeguridad } = context.switchToHttp().getRequest<AuthorizedRequest>();

    if (!contextoSeguridad) {
      throw new ForbiddenException("ContextoSeguridad missing — PermissionsGuard must run after JwtAuthGuard");
    }

    if (!contextoSeguridad.tienePermiso(codigoAccion)) {
      throw new ForbiddenException(`Missing permission: ${codigoAccion}`);
    }

    return true;
  }
}
```

`PermissionsGuard` **neither resolves nor caches permissions**: it only asks the
`ContextoSeguridad` that `JwtAuthGuard` left on the request. Used without `JwtAuthGuard` before it,
it denies. A handler without `@RequiereAccion` is not evaluated, but the endpoint audit (§6)
guarantees that only registration, login and health are left without a code. Controllers use
`@UseGuards(JwtAuthGuard, PermissionsGuard)` and read the context with `@ContextoActual()`.

**Endpoints that use both patterns:**

- `GET /security/matrix` (`SecurityController`) — returns `PermissionMatrix`: `{ role, modulos }`,
  the caller's permitted `Accion`es grouped by `Modulo` and `Formulario`.
- `GET /auth/me` — returns `{ user, permisos }`, where `permisos` is `contexto.listarAcciones()`.
  It is what `apps/web` uses to show only what is allowed (menu, buttons and routes); the server
  checks every request anyway.

```ts
// apps/api/src/modules/security/presentation/security.controller.ts
@Controller("security")
export class SecurityController {
  constructor(private readonly obtenerMatrizUseCase: ObtenerMatrizUseCase) {}

  @Get("matrix")
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequiereAccion("security.viewMatrix")
  matrix(@CurrentUser() user: JwtPayload, @ContextoActual() contexto: ContextoSeguridad): Promise<PermissionMatrix> {
    return this.obtenerMatrizUseCase.execute(user.role as PersonaTipo, contexto);
  }
}
```

---

## 6. Unit tests of the patterns

The patterns and their integration are covered by Vitest specs. Except where stated, they belong
to the unit tier (no database):

- **Composite** — `security/domain/contexto-seguridad.spec.ts`: builds a nested tree by hand
  (`GrupoPermisos` with subgroups and `Accion` leaves) and checks that `tienePermiso` grants an
  action whatever its depth and denies a missing one; that `listarAcciones` flattens the leaves and
  does not repeat a code reachable from two roots of a transient group; that `cargarMatriz`
  replaces the root; that an empty `GrupoPermisos` evaluates to `false`; that `remover` removes
  only the child with the same `id`; and that `Accion.agregar`/`remover` throw — a leaf admits no
  children (an invariant of the pattern).
- **Seed catalog** — `security/domain/catalogo-matriz.spec.ts`: an exact number of `Accion`es, with unique
  codes, each with an existing `Formulario` and default group and traced to at least one use case,
  except the seven of chat and backups; none of the retired codes (`board.*`, `candidate.*`);
  distinct UUIDs; and the traversal helpers (`subgruposDe`, `conDescendientes`,
  `accionesPorDefectoDe`).
- **Factory** — `security/application/factories/matriz-permisos.factory.spec.ts`: each concrete
  factory has the roots and grants expected for its role (e.g. the `Recruiter` has no `cv.*`; the
  `Postulante` has no `branch.viewCv`; the `Administrador` holds `auth.*`, `security.*`,
  `usuario.*` and `backup.*` plus listing, reassigning and reactivating branches and listing
  `Recruiter`s; no role but the `Administrador` administers the matrix — business rule BR-4);
  `crearFactories` yields one factory per role; every group and every `Accion` is reachable from
  some factory; `otorgarRaices` hands over the roots of the role; and `sembrar` writes only groups.
- **Sync** — `security/application/use-cases/sincronizar-matriz.use-case.spec.ts`: the order of the
  steps (modules and forms, groups of each role, `Accion`es, and only at the end the `Persona`s
  without roots) and that nobody who already holds roots receives any.
- **Session** — `auth/domain/sesion.spec.ts` (`estaVigente`, `cerrar` never extending an ended
  session, a single initialization of the context),
  `auth/application/contextos-sesion.store.spec.ts` and
  `auth/application/use-cases/validar-sesion.use-case.spec.ts` (looks up by the token's hash,
  refuses a session expired or closed by logout, and closes a live one whose context this process
  does not have).
- **Guards** — `common/guards/permissions.guard.spec.ts` (grants, denies with 403, and denies
  without a context instead of resolving permissions on its own) and
  `shared/auth/jwt-auth.guard.spec.ts` (no token, an invalid token and a valid token without a live
  `Sesion` are refused; with a live `Sesion` it attaches the claims, the `sesionId` and the
  context).
- **Endpoint audit** — `common/guards/endpoint-permissions.audit.spec.ts`: walks by reflection all
  the controllers of `src/modules` and checks that only registration, login and health carry no
  code; that every other handler carries `JwtAuthGuard` and then `PermissionsGuard`; that each code
  exists in the catalog; and that no code is repeated — one code per handler. A controller added
  later is audited without editing the spec.

With the test database up, the integration and e2e tiers join in:
`security/infrastructure/drizzle-componente-permiso.repository.int.spec.ts` and the suites
`test/security-matrix.e2e-spec.ts`, `test/administracion-matriz.e2e-spec.ts`,
`test/permisos-por-rol.e2e-spec.ts` and `test/sesion.e2e-spec.ts` (login → me → logout → the same
token stops working, and a change of permissions applies from the next login).

Commands to run them:

```sh
pnpm --filter api test -- security   # the patterns: Composite, Factory, sync
pnpm --filter api test               # the whole unit tier, incl. Sesion, guards and the audit
pnpm --filter api test:db            # integration + e2e (needs the test database, see the RUNBOOK)
```

---

## 7. References

- [`.agents/ubiquitous-language.md`](../.agents/ubiquitous-language.md) — the project's canonical
  domain glossary (in English, with the specification's Spanish terms) and, next to it,
  [`.agents/ubiquitous-language-invariants.md`](../.agents/ubiquitous-language-invariants.md) with
  the product's invariants (10 and 12 to 15 describe security).
- Source of the security module: `apps/api/src/modules/security/`, `apps/api/src/modules/auth/`,
  `apps/api/src/shared/auth/` and `apps/api/src/common/{guards,decorators}/`.
- Gang of Four, *Design Patterns: Elements of Reusable Object-Oriented Software* — Composite
  (p. 163) and Factory Method / Abstract Factory (p. 107, 87), the classic patterns this
  implementation is based on.

### 7.1 Errata in the academic deliverable

The code follows version 8.0 of the academic deliverable (*Evaluación Final*, 2026-09-27). Its
figures contradict one another, so the rule of
[ADR-0101](../.agents/adr/0101-code-follows-the-spec-class-diagram-first.md) applies: **class
diagram 19.13 governs**, the last refinement of the document's ICONIX chain; what 19.13 does not
draw is taken from data model 20.1, sequences 19.1–19.2 and methods view 18.10; and a figure that
contradicts the governing one **is recorded as an erratum and never implemented**. In security and
identity the code also takes the specification's names literally (`ListaUsuarios`,
`nombreCompleto`, `agregar`/`remover`).

Each list of errata for the next version of the document is kept with the specification that found
it. The two older lists are not copied here:

- security (Figs. 18.9, 19.13, 20.1, 18.10, 19.1, 19.2 and 17.5), in the section "Errata for the
  Document" of the
  [security alignment specification](../.agents/specs/2026-10-12-security-module-spec-alignment.md#errata-for-the-document),
  written against the *Evaluación Parcial 1* edition of version 8.0;
- the job-search domain, in the section of the same name of the
  [iteration 1 specification](../.agents/specs/2026-12-21-iteration-1-core-gaps.md#errata-for-the-document).
- technical evaluations (RF21–RF25), in the section of the same name of the
  [iteration 2 specification](../.agents/specs/2026-12-21-iteration-2-evaluations.md#errata-for-the-document).

The list for technical evaluations is reproduced here in full. A "decision" is a row of that
specification's table of settled decisions.

| Where in the document | Erratum |
|---|---|
| RN-06 and Fig. 14.4 | They discard an attempt when `fechaLimite` passes during `EnCurso`, against RF23 and rule 4 of RF_Core_23 (decision 1) |
| Fig. 14.4 | It archives only from `Corregida` and `Vencida`; it lacks closing a branch with an unfinished evaluation (decisions 6 and 22) |
| RF_Core_24, rule 2 | It sends every code item to manual correction, even a blank one (decision 21) |
| RF_Core_25, rule 5 and flow B | They foresee a verdict on an archived branch, which cannot happen once closing a branch cancels its evaluation |
| Fig. 16.11 | It ties the deadline's `Recordatorio` to the Recruiter (decision 24) |
| 19.20 and 20.2, `PlantillaTest` | There is no publication date, though Fig. 16.10 shows three states, and no link between the versions of one template |
| 19.20 and 20.2 | They link an evaluation to one `HitoProceso`, while CU-22 to CU-24 register one per event |
| 20.2 | It lacks `plantillaCodigo`, which 19.20 gives `PreguntaCodigo`; a link from the evaluation to its Postulante, which 19.20 draws, though the code reaches the Postulante through the branch; and a link from the `Recordatorio` to the evaluation |
| 19.16 | It calls `buscarVigentesPorRama`, absent from `RepositorioEvaluaciones` in 19.20 |
| 20.2 | It gives a template's technologies a table of their own, `PlantillaTecnologia`, where 19.20, which governs (ADR-0101), draws an attribute |
| 19.20 | It stores `modalidad` in `PlantillaTest`, though the mix of its questions already says it: the code computes it |
| 19.20 | It gives `RepositorioResultados` a `buscarPorPostulante` with no caller, because the analytics read through their own read repository |
| 19.20 | It draws repositories that save without a lock. `guardar` is `agregar` and `modificar` in the code, `buscarVencidas` is `buscarPorCerrar`, and `buscarPendientesRevision` has no caller |
| §12.4 | It names an approval threshold per technology that no figure models (decision 5) |
| RF25 and RF_Core_25 | RF25 adjusts the ROI without giving a formula (decision 4), and RF_Core_25 reclassifies the heatmap without saying how (decision 26) |
| Fig. 16.14 | It marks Node and API REST as "parciales", a category with no rule, though the same screen lists Node as a gap and API REST as approved |
| Figs. 16.10 to 16.14 | They use technologies outside the catalog: SQL, CSS, API REST, Algoritmos (decision 20) |
