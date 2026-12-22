# Arquitectura de JobBranch — Documento de estilo arquitectónico

> Documento académico (español) que describe y **abstrae** la arquitectura del software
> **JobBranch**. Su objetivo es responder: *¿qué estilo arquitectónico responde mejor a los
> requerimientos actuales del proyecto y por qué?*, sustentándolo en el código real del
> repositorio. Para el detalle operativo (setup, comandos) ver [`README.md`](../README.md) y
> [`RUNBOOK.md`](./RUNBOOK.md); para el modelo de dominio y los patrones de diseño, ver
> [`DOCUMENTACION.md`](./DOCUMENTACION.md) y [`GUIA-ARQUITECTURA-JOBBRANCH.md`](./GUIA-ARQUITECTURA-JOBBRANCH.md).

## Contenido

1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Abstracción de la arquitectura](#2-abstracción-de-la-arquitectura)
3. [Estilo principal: arquitectura en N capas sobre cliente-servidor](#3-estilo-principal-arquitectura-en-n-capas-sobre-cliente-servidor)
4. [Sub-estilo interno de la API: arquitectura hexagonal (por casos de uso)](#4-sub-estilo-interno-de-la-api-arquitectura-hexagonal-por-casos-de-uso)
5. [Vistas arquitectónicas](#5-vistas-arquitectónicas)
6. [Estilos y patrones complementarios](#6-estilos-y-patrones-complementarios)
7. [Decisiones arquitectónicas y alternativas](#7-decisiones-arquitectónicas-y-alternativas)
8. [Atributos de calidad y tácticas](#8-atributos-de-calidad-y-tácticas)
9. [Restricciones y deuda arquitectónica conocida](#9-restricciones-y-deuda-arquitectónica-conocida)
10. [Conclusión](#10-conclusión)

---

## 1. Resumen ejecutivo

**El estilo arquitectónico que mejor se adapta a los requerimientos actuales de JobBranch es la
arquitectura en N capas (layered), sobre un patrón base cliente-servidor.**

JobBranch es una aplicación web multi-usuario que gestiona la búsqueda laboral como un pipeline:
requiere una interfaz rica para varios roles, un backend que concentre la regla de negocio, una
persistencia transaccional y — sobre todo — **control de acceso jerárquico, trazabilidad y
testabilidad**. Estos requerimientos se resuelven naturalmente separando el sistema en capas
horizontalmente apiladas, donde cada capa solo conoce a la inmediata inferior:

- **Presentación** (Next.js) → **Aplicación / API** (NestJS) → **Dominio** (regla de negocio pura) →
  **Persistencia** (Drizzle + PostgreSQL), con un **contrato de dominio compartido**
  (`@repo/models`, esquemas Zod) como columna vertebral tipada entre las capas.

Dentro de la capa de API, el proyecto **refina** el estilo en capas con una arquitectura
**hexagonal (puertos y adaptadores / por casos de uso)**: cada módulo separa `presentation/`,
`application/` (casos de uso), `domain/` (interfaz del repositorio) e `infrastructure/`
(implementación Drizzle), con **inversión de dependencias**. Es la táctica que hace que la regla de
negocio sea testeable sin base de datos y que la persistencia sea intercambiable.

Así, la abstracción correcta no es "N capas *o* hexagonal", sino **N capas como estilo global
(cliente-servidor de 3 plataformas) y hexagonal como estilo interno de la capa de negocio**, unidos
por contratos Zod compartidos y por un pipeline de guards de seguridad transversal.

---

## 2. Abstracción de la arquitectura

La siguiente abstracción representa el sistema completo, omitiendo detalles de implementación:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  ACTORES:  Postulante · Recruiter · Administrador                           │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │  HTTPS / JSON (REST + JWT)
                                   ▼
┌──────────────────────────── CAPA DE PRESENTACIÓN ───────────────────────────┐
│  apps/web — Next.js 16 (App Router) · React 19 · Tailwind · TanStack Query  │
│  Pantallas: la lista está en MANUAL-USUARIO.md §5                           │
│  Componente → Hook → Service → utilidad api → Axios                         │
│  (filtra menú/rutas/botones por permisos — solo cosmético)                  │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │  HTTP + Authorization: Bearer <JWT>
                                   ▼
┌──────────────────────────── CAPA DE APLICACIÓN ─────────────────────────────┐
│  apps/api — NestJS 11 (puerto 3001)                                         │
│  Pipeline: JwtAuthGuard → PermissionsGuard(@RequiereAccion) →               │
│            Controller + ZodValidationPipe(@repo/models) → Caso de Uso       │
│  Módulos: auth · users · persona · security · publicaciones · branches ·    │
│           cv-versions · evaluaciones · notificaciones · chat · analytics ·  │
│           followup · backup · health                                        │
│  Eventos en proceso: user.created · hito.created · branch.archived · …      │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │  puerto (interfaz)  ◄── inversión de dependencias
                                   ▼
┌──────────────────────────── CAPA DE DOMINIO ────────────────────────────────┐
│  Contrato compartido: packages/models — esquemas Zod (Usuario, Persona,      │
│  Application, CvVersion, Recordatorio, métricas…): UNA sola fuente de verdad│
│  Entidades puras: Sesion, Composite de permisos, EvaluacionTecnica (State), │
│  PlantillaTest, Vacante…                                                    │
│  Puertos: BranchRepository, ListaUsuarios, CatalogoPlantillas…              │
└──────────────────────────────────┬──────────────────────────────────────────┘
                                   │  adaptador (implementa el puerto)
                                   ▼
┌─────────────────────────── CAPA DE PERSISTENCIA ────────────────────────────┐
│  infrastructure/ → Drizzle ORM 0.45 → PostgreSQL 17 (Docker, :5432)         │
│  Migraciones drizzle-kit · transacciones · borrado lógico · hitos inmutables│
└─────────────────────────────────────────────────────────────────────────────┘
```

Tres propiedades sostienen la abstracción:

1. **Las dependencias apuntan hacia abajo y solo hacia abajo** (`presentación → aplicación →
   dominio ← infraestructura`); ninguna capa superior conoce a una inferior saltándose a la de
   en medio (el frontend jamás toca SQL; el caso de uso jamás importa de `infrastructure/`).
2. **El dominio es compartido, no duplicado**: `@repo/models` define cada entidad una vez y la
   consumen ambos extremos, de modo que un cambio de forma rompe en compilación en los dos lados.
3. **La seguridad es transversal a las capas**: autenticación (JWT + `Sesion` persistida),
   autorización (árbol Composite de permisos) y pertenencia (caso de uso) se resuelven en capas
   distintas del recorrido de una petición.

---

## 3. Estilo principal: arquitectura en N capas sobre cliente-servidor

### 3.1 Justificación frente a los requerimientos

| Requerimiento del proyecto | Cómo lo resuelve el estilo en capas |
|---|---|
| Interfaz rica para 3 roles con permisos distintos | La capa de presentación es independiente y consume la API por HTTP; el filtrado de UI es un reflejo cosmético de los permisos del servidor |
| Toda la lógica de negocio centralizada y consistente (RF01–RF16, BR-1 a BR-11) | Una sola capa de aplicación/dominio; el frontend no puede contener reglas de negocio divergentes |
| Trazabilidad transaccional (rama + hito, CV + snapshot, persona + raíces) | La capa de persistencia encapsula transacciones en un solo lugar (11 transacciones en la API) |
| Testeo posible sin base de datos | La separación por capas permite testear la capa de dominio/aplicación con mocks de puertos (tier unitario) |
| Evolución por iteraciones (módulos nuevos: mensajería, evaluaciones, publicaciones) | Un módulo nuevo es una carpeta nueva bajo `modules/`, sin tocar capas existentes |

### 3.2 Las capas concretas

| # | Capa | Ubicación | Responsabilidad | Prohibición |
|---|---|---|---|---|
| 1 | Presentación (web) | `apps/web/app/`, `features/` | Pintar, validar formularios, cachear con TanStack Query | Nunca importa axios directamente ni accede a la BD |
| 2 | Aplicación (API) | `apps/api/src/modules/*/presentation/` | Frontera HTTP: guards, `ZodValidationPipe`, decoradores | Nunca contiene SQL ni regla de negocio |
| 3 | Casos de uso | `modules/*/application/use-cases/` | Orquestar una acción de negocio (`execute()`) | Nunca importa de `infrastructure/` ni `presentation/` |
| 4 | Dominio | `modules/*/domain/` + `packages/models` | Entidades, puertos (interfaces), errores, eventos | Nunca conoce HTTP, Drizzle ni Node de infraestructura |
| 5 | Infraestructura | `modules/*/infrastructure/`, `src/database/` | Implementar puertos con Drizzle/Postgres | Única capa con SQL |

El flujo de datos es **unidireccional**: `hook → service → api.utility → axios → guards →
controller → caso de uso → puerto → repositorio Drizzle → Postgres`, y la respuesta regresa por el
mismo conducto hasta la caché de TanStack Query.

### 3.3 Por qué N capas y no otros estilos

| Estilo alternativo | Por qué se descarta (hoy) |
|---|---|
| **MVC clásico** | Acopla el controlador a los modelos y la persistencia; no da la inversión de dependencias que necesitan los tests sin BD ni la regla de negocio transversal a HTTP |
| **Microservicios** | El equipo, el volumen y el dominio no lo justifican: un monolito modular bien dividido evita la complejidad de red, el consistencia distribuida y el despliegue múltiple; los módulos ya son fronteras claras por las que luego se podría partir |
| **Serverless / functions** | Exigiría statelessness total; el diseño mantiene `ContextoSeguridad` en memoria por sesión y sesiones persistidas, lo que encaja mal con instancias efímeras |
| **ESB / capa de mensajería** | Los eventos actuales son en proceso (`EventEmitter2`); un broker solo se justifica con múltiples instancias o consumidores externos (no existe hoy) |
| **Hexagonal pura en todo el sistema** | Hexagonal describe mejor la capa de negocio; el frontend y la infraestructura siguen siendo, naturalmente, capas de I/O — hence la combinación |

---

## 4. Sub-estilo interno de la API: arquitectura hexagonal (por casos de uso)

Dentro de `apps/api`, cada módulo adopta la forma hexagonal / puertos y adaptadores:

```
modules/<feature>/
├── presentation/        Controller + ZodValidationPipe      (adaptador primario: HTTP)
├── application/
│   ├── use-cases/       Un *UseCase por acción, execute()    (orquestación pura)
│   ├── listeners/       @OnEvent — reacciones a eventos
│   └── factories/       p. ej. MatrizPermisosFactory por rol
├── domain/              Puerto: interfaz + token DI + errores/eventos (contrato)
└── infrastructure/      Drizzle<...>Repository               (adaptador secundario: BD)
```

- **Inversión de dependencias:** el caso de uso depende de `BranchRepository` (interfaz en
  `domain/`); `DrizzleBranchRepository` la implementa y NestJS la enchufa por token
  (`{ provide: BRANCH_REPOSITORY, useClass: DrizzleBranchRepository }`).
- **Reglas transversales obligatorias:** logging con `AppLogger` (prohibido `console.*`) y emisión
  de **eventos de dominio tipados** después de persistir (`user.created` → `UserCreatedListener`),
  que desacoplan "pasó algo" de "quién reacciona".
- **Patrón de referencia:** `modules/users/` (módulo completo con las cuatro capas + evento +
  listener); `modules/health/` es el mínimo (solo controller).

**Ejemplo de recorrido (alta de rama):** `CreateBranchDialog → useCreateApplication →
branches.service → POST /branches → JwtAuthGuard → PermissionsGuard(@RequiereAccion 'branch.create')
→ ZodValidationPipe(createApplicationSchema) → CreateBranchUseCase → BranchRepository (puerto) →
DrizzleBranchRepository → db.transaction { find-or-create empresa/vacante + validar CV + insert
applications + insert hito inicial } → JSON → TanStack Query invalida ["applications"],
["analytics","overview"], ["followup"]`.

---

## 5. Vista s arquitectónicas

Sigue la descomposición clásica en vistas (contexto, módulos, componentes y conexiones, datos,
despliegue).

### 5.1 Vista de contexto

```
            ┌──────────────┐      ┌──────────────┐      ┌───────────────────┐
            │ Postulante   │      │ Recruiter    │      │ Administrador     │
            └──────┬───────┘      └──────┬───────┘      └────────┬──────────┘
                   │                    │                       │
                   └────────────┬───────┴───────────────────────┘
                                ▼  REST + JWT
                     ┌─────────────────────┐
                     │  JobBranch (sistema)│◄──── seed (db:seed: matriz,
                     └──────────┬──────────┘      datos demo, Admin inicial)
                                │
              ┌─────────────────┼──────────────────┐
              ▼                 ▼                  ▼
      ┌──────────────┐  ┌───────────────┐  ┌────────────────┐
      │ PostgreSQL   │  │ Docker        │  │ Fuente externa │
      │ 17 (datos)   │  │ (orquestación)│  │ (PDF/DOCX CV)  │
      └──────────────┘  └───────────────┘  └────────────────┘
```

Sistema externo único de confianza: la base de datos. No hay servicios de terceros (email,
WebSockets, OAuth) hoy — decisión explícita, ver §7.

### 5.2 Vista de módulos (estructura estática)

```
job-branch-uai/  (monorepo Turborepo + pnpm workspaces)
├── apps/
│   ├── web/        Next.js 16 — presentación
│   └── api/        NestJS 11  — aplicación + dominio + infraestructura
│       └── src/modules/: auth · users · persona · security · publicaciones ·
│                        branches · cv-versions · evaluaciones · notificaciones ·
│                        chat · analytics · followup · backup · health
├── packages/
│   ├── models/               @repo/models — contrato de dominio Zod (compartido)
│   ├── typescript-config/    tsconfig base compartido
│   └── vitest-config/        presets de testing compartidos
├── docs/                     documentación
├── docker-compose.yml        postgres + postgres-test + api + web
└── turbo.json                orquestación de build/lint/check-types/test
```

Regla de dependencias del monorepo: `apps/* → @repo/models` (un solo sentido); las dos apps
**nunca** se importan entre sí — `web` llega a `api` solo por HTTP.

El módulo `evaluaciones` (RF21–RF25) tiene la misma forma que los demás. En `domain/` están el banco
de tests (`PlantillaTest`, `Pregunta`, puerto `CatalogoPlantillas`), la `EvaluacionTecnica` con una
clase por estado (patrón State) y los puertos `RepositorioEvaluaciones` y `RepositorioResultados`.
Escribe los hitos de sus evaluaciones en la rama y se entera de que una rama se cerró por los eventos
de `branches`; `branches` no sabe que las evaluaciones existen (ADR-0106).

### 5.3 Vista de componentes y conexiones (comportamiento dinámico)

Componentes en ejecución de la capa web:

```
Página (route group (dashboard)) ──▶ AuthGuard ──▶ Sidebar + RoutePermissionGuard
                                   ──▶ Vista (features/*) ──▶ Hook (useQuery/useMutation)
                                   ──▶ Service ──▶ utilidad api ──▶ Axios (interceptor Bearer)
                                   ──▶ caché TanStack Query (queryKey, staleTime 30 s,
                                       invalidación en cascada tras mutaciones)
```

Componentes en ejecución de la capa API (por petición autenticada):

```
Request ──▶ JwtAuthGuard (firma/expiración JWT + ValidarSesionUseCase por SHA-256(token))
        ──▶ PermissionsGuard (@RequiereAccion → ContextoSeguridad.tienePermiso → árbol Composite)
        ──▶ Controller (ZodValidationPipe, @CurrentUser, @ContextoActual)
        ──▶ Caso de uso (valida pertenencia sobre los datos)
        ──▶ Puerto ──▶ Repositorio Drizzle ──▶ Postgres
        ──▶ (tras persistir) EventEmitter2 ──▶ listeners @OnEvent
```

Tres tipos de conexión coexisten: **request/response** síncrono HTTP (dominante),
**llamada por inyección de dependencias** (puerto → adaptador) y **eventos en proceso**
(publicador/observador, `user.created`, `hito.created`, `branch.archived`, `evaluacion.asignada`,
`evaluacion.corregida`, …).

### 5.4 Vista de datos

```
usuarios 1──◆ 1 personas (tipo: postulante|recruiter|administrador)
   ├── 0..* sesiones (token_jwt = SHA-256; expiran, nunca se borran)
   ├── 0..* applications ──1──▶ vacantes ──N──▶ empresas
   │        ├── 0..* hitos (inmutables: solo INSERT/SELECT)
   │        │        └── 0..* feedback
   │        ├── 0..* recordatorios
   │        └── 0..* evaluaciones_tecnicas ──N──▶ plantillas_test
   │                 ├── 0..1 recordatorios (el aviso de la fecha límite)
   │                 ├── 0..* respuestas_candidato ── 0..1 correcciones_manuales
   │                 └── 0..* resultados_tecnologia (uno por tecnología)
   └── 0..* cv_versions (snapshot_vacante_id nullable)

plantillas_test 1── 0..* preguntas 1── 0..* opciones_respuesta (banco compartido, sin dueño)

componentes (árbol Composite: grupo|accion, padre_id) ◄── persona_componentes (raíces por Persona)
modulos 1── 0..* formularios 1── 0..* accion (catálogo fuera del árbol)
```

Propiedades: integridad referencial por FK (sin cascadas), `UNIQUE` (email, `persona_componentes`
PK compuesta…), un `CHECK` que distingue grupo de acción, **borrado lógico** para entidades
transaccionales (prohibición de `DELETE` fuera de la administración de la matriz) y **hitos
inmutables** como registro de auditoría del pipeline.

### 5.5 Vista de despliegue

```
Host (dev) o Docker Compose:
  postgres      :5432  (bd `api`)
  postgres-test :5433  (bd `api_test`, solo tiers de test)
  api           :3001  (NestJS, variable PORT; CORS → http://localhost:3000)
  web           :3000  (Next.js)
```

Imágenes Docker multi-stage con `turbo prune` (API como usuario no-root). **Restricción de
despliegue:** una sola instancia de la API — los `ContextoSeguridad` viven en memoria del
proceso (ver §9).

---

## 6. Estilos y patrones complementarios

| Estilo / patrón | Rol en la arquitectura | Evidencia en el código |
|---|---|---|
| **Repository** (patrón) | Contrato abstracto de persistencia por módulo | `BranchRepository` vs `DrizzleBranchRepository`, `ListaUsuarios`, `ComponentePermisoRepository` |
| **Use Case** (patrón) | Una acción de negocio = una clase `execute()` | `CreateBranchUseCase`, `GenerateRemindersUseCase`, `SincronizarMatrizUseCase` |
| **Dependency Injection** (patrón) | Enchufa puerto → adaptador | tokens `BRANCH_REPOSITORY`, `MATRIZ_PERMISOS_FACTORIES` |
| **Composite** (patrón, obligatorio) | Matriz de permisos jerárquica reestructurable en runtime | `ComponentePermiso` / `GrupoPermisos` / `Accion`, `ContextoSeguridad` |
| **Factory / Abstract Factory** (patrón, obligatorio) | Raíces de permisos por defecto por rol | `PostulanteMatrizFactory`, `RecruiterMatrizFactory`, `AdministradorMatrizFactory` |
| **State** (patrón) | Ciclo de vida de una evaluación: cada estado define qué transiciones admite | `EstadoEvaluacion` y sus ocho subclases (`modules/evaluaciones/domain/estado-evaluacion.ts`) |
| **Observer / Domain Events** (estilo) | Desacoplar efectos secundarios de la acción principal | `EventEmitter2` + `@OnEvent` listeners |
| **DTO + Validation Pipe** (estilo) | Validar la frontera con el mismo esquema en cliente y servidor | `ZodValidationPipe` + `zodResolver` en react-hook-form |
| **MVC ligero en el frontend** (estilo) | Vista → hook → service → cliente HTTP | regla `nextjs-api-workflow.md` de `apps/web` |

---

## 7. Decisiones arquitectónicas y alternativas

| # | Decisión | Alternativa descartada | Razón |
|---|---|---|---|
| AD-1 | Monorepo Turborepo + pnpm con `@repo/models` compartido | Repos separados + contrato OpenAPI generado | Contrato tipado end-to-end en compilación, sin tooling extra de generación; cambios atómicos en un commit |
| AD-2 | Arquitectura en capas + hexagonal dentro de la API | MVC | Inversión de dependencias, testeo sin BD, regla de negocio independiente de HTTP |
| AD-3 | JWT firmado **más** `Sesion` persistida (SHA-256 del token) + logout por expiración | JWT stateless puro | Permite revocar sesión en servidor; una filtración de la BD no expone tokens vivos |
| AD-4 | Matriz de permisos **persistida** (Composite en tablas) y evaluada en runtime | RBAC codificado (roles fijos en código) | RF15 exige una matriz jerárquica administrable por el `Administrador` sin desplegar código |
| AD-5 | Permisos resueltos **una vez al iniciar sesión** (contexto en memoria) | Resolver el árbol en cada petición | Rendimiento; contraparte: una sola instancia de API (§9) |
| AD-6 | Eventos **en proceso** (`EventEmitter2`) | Broker (Kafka/RabbitMQ) | Un solo proceso y sin consumidores externos; el broker agregaría operación sin beneficio hoy |
| AD-7 | Recordatorios anti-ghosting generados por un **job diario** dentro de la API (`@nestjs/schedule`) | Generación *lazy* al consultar `GET /followup` | La especificación pide que los genere el Sistema; contraparte: el job depende de que la única instancia esté levantada |
| AD-8 | Métricas recalculadas por request (lectura plana + folds en memoria) | Tablas/materialización de métricas | Volumen actual bajo, criterio < 3 s; evita invalidación de caché derivada |
| AD-9 | Sin OAuth | Federación (RF14) | Alcance acotado: solo auth nativa (BCrypt + JWT); el `authProvider` queda previsto |
| AD-10 | El ciclo de vida de `EvaluacionTecnica` con el patrón **State**: una clase por estado | Un campo de estado con condicionales en cada operación, como en `Vacante` | Ocho estados (fig. 14.4) y muchas transiciones prohibidas: cada estado dice en un solo lugar qué admite, y lo demás se rechaza por defecto. Contraparte: agrega clases que la figura 19.20 no dibuja |
| AD-11 | `evaluaciones` **reacciona a los eventos** de `branches` cuando una rama se cierra, y un job cancela lo que un evento perdido dejó abierto (ADR-0106) | (a) Cancelar la evaluación en la misma transacción que cierra la rama. (b) Confiar solo en el evento | (a) `branches` cambiaría el estado sin pasar por las clases de estado, y las reglas vivirían en dos lugares. (b) Los eventos se emiten después del commit y no se guardan: una caída dejaría para siempre una evaluación sin terminar en una rama cerrada |

Dos consecuencias de AD-11: durante un instante una rama cerrada puede tener todavía una evaluación
sin terminar, por lo que iniciar, responder, entregar, corregir y emitir el veredicto verifican que
la rama siga abierta; y la pasada del job no es redundante con el listener, es la que garantiza la
regla después de una caída.

---

## 8. Atributos de calidad y tácticas

| Atributo | Requerimiento | Tácticas arquitectónicas |
|---|---|---|
| **Seguridad** | Autenticar, autorizar por matriz jerárquica, acotar datos al dueño | Pipeline de guards en dos niveles (`JwtAuthGuard` + `PermissionsGuard`); hashes BCrypt (10 rounds) y SHA-256 de tokens; auditoría por reflexión que exige un `Accion` por endpoint; UI filtra pero **el servidor siempre revalida**; pertenencia validada en el caso de uso |
| **Testabilidad** | Tiers unit / integración / e2e con Vitest | Puertos e inyección (mocks sin BD); funciones puras `fold*` para métricas; `postgres-test` dedicado para los tiers con BD; specs de auditoría de endpoints |
| **Mantenibilidad** | Un solo equipo, cambios frecuentes por iteración | Módulos autocontenidos con la misma forma; Biome único (lint + formato); contratos compartidos; logging obligatorio con contexto de clase |
| **Rendimiento** | Métricas < 3 s; UI ágil | Consultas planas sin N+1 (`inArray`, joins explícitos); folds en memoria; caché TanStack `staleTime: 30 s` + invalidación selectiva; caché de Turborepo en build |
| **Disponibilidad** | Demo funcional, datos consistentes | Health check `GET /health` (ping a BD); transacciones en operaciones multi-tabla; estado derivado siempre consistente con su timeline (rama + hito en la misma transacción) |
| **Evolucionabilidad** | Iteraciones sucesivas sobre la misma base (las evaluaciones técnicas fueron la última) | Un módulo nuevo = carpeta nueva + `Accion` nueva + migración; un rol nuevo = una fábrica + una entrada en un `Record`; eventos ya existen como base para notificaciones |

---

## 9. Restricciones y deuda arquitectónica conocida

Estas son limitaciones **conocidas y aceptadas** hoy; cada una se gestiona como riesgo en
[`GESTION-RIESGOS.md`](./GESTION-RIESGOS.md):

1. **Una sola instancia de la API.** Los `ContextoSeguridad` de las sesiones vivas están en
   memoria (`ContextosSesionStore`); un reinicio cierra todas las sesiones (los usuarios deben
   volver a iniciar sesión). Impide escalar horizontalmente sin rediseñar. Los jobs programados
   también suponen una sola instancia, incluido el que cada minuto cierra las evaluaciones
   vencidas, recuerda las fechas límite y consolida los resultados.
2. **Contrato documento ↔ código no sincronizado.** Las divergencias registradas (el Recruiter como
   cuenta o como texto, OAuth no implementado, chat y respaldos fuera del modelo de la
   especificación, y la [fe de erratas](./DOCUMENTACION.md#71-errata-in-the-academic-deliverable))
   deben conocerse para no contradecirse.
3. **Sin CI.** Los tiers con BD se corren manualmente; solo el tier unitario es apto para
   ejecución headless.

---

## 10. Conclusión

**Abstracción final:** JobBranch se representa como un sistema **cliente-servidor en N capas**:
una capa de presentación (Next.js) que consume por HTTP una capa de aplicación (NestJS) organizada
internamente en **hexagonal / casos de uso**, sobre una capa de dominio **compartida por contrato
Zod** (`@repo/models`) y una capa de persistencia (Drizzle + PostgreSQL), con la seguridad
(jerárquica, basada en Composite) y los eventos de dominio atravesando las capas de forma
transversal.

La elección es la que mejor se adapta a los requerimientos actuales porque el proyecto exige
**varias iteraciones sobre la misma base**, **control de acceso administrable en runtime**,
**trazabilidad transaccional** y **pruebas en tres niveles** — y el estilo en capas con hexagonal
interno ofrece exactamente esas fronteras sin imponer la complejidad operativa de estilos más
distribuidos. Las restricciones conocidas (instancia única, sin CI) están identificadas y
gestionadas como riesgos, no como sorpresas.

---

### Referencias

- Código fuente: `apps/api/src/`, `apps/web/`, `packages/models/`.
- Reglas de arquitectura: `.agents/rules/use-case-based-architecture.md`,
  `apps/web/.agents/rules/nextjs-api-workflow.md`, `AGENTS.md` (raíz y por app).
- [`DOCUMENTACION.md`](./DOCUMENTACION.md) — patrones Composite y Factory extremo a extremo.
- [`GUIA-ARQUITECTURA-JOBBRANCH.md`](./GUIA-ARQUITECTURA-JOBBRANCH.md) — modelo de dominio y
  mapeo artefactos de especificación ↔ código.
- Bass, Clements, Kazman — *Software Architecture in Practice* (vistas y atributos de calidad);
  Fowler — *Patterns of Enterprise Application Architecture* (capas, Repository, Gateway).
