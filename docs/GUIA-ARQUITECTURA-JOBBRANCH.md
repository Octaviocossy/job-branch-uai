# Guía de Arquitectura de JobBranch — Manual de estudio

> Documento de estudio para las materias **Ingeniería de Software** y **Trabajo de Diploma**.
> Guía original de **Ailén Rodríguez**, actualizada al 2026-12-22 para describir el código después de
> la iteración 1 del equipo (épica #44), los cambios del issue #57 y la iteración 2 (épica #60,
> evaluaciones técnicas).
>
> **Cómo se verificó:** leyendo el código, sin ejecutar la aplicación, los tests ni la base de datos.
> Lo que dice **(sin verificar)** viene de la versión anterior o de otro documento y no se comprobó.
>
> **Documento de dominio que rige:** UAI *Ingeniería de Software*, Evaluación Final, v8.0 del
> 2026-09-27 (ADR-0101). La versión anterior citaba además otros PDF; sus números de sección y figura
> no se comprobaron.

## Leer primero: lo que cambió respecto de la versión anterior

| Antes decía | Hoy el código hace |
|---|---|
| Publicaciones, alertas y notificaciones: no implementadas | Implementadas: módulos `publicaciones` y `notificaciones` |
| Mensajería: no implementada | Implementada: módulo `chat` |
| Sin WebSockets, email ni scheduler | Gateway WebSocket, email con `nodemailer` y jobs `@Cron` |
| `Archivado` es un estado de la rama | `archived` es un **flag**; la rama conserva su estado, se pide motivo y se puede reactivar |
| Hito = fecha, estado, nota | Hito **auditado**: tipo, emisor, hora del servidor y observaciones |
| Anti-ghosting perezoso, sin cron | Job diario a las 08:00 (Argentina); `GET /followup` solo lee |
| Umbral elegible por query | Dos valores globales por variable de entorno (7 y 15) |
| El reclutador son 3 columnas de texto | Hay dos clases de rama: las publicadas tienen un **Recruiter responsable** (cuenta real) |
| Feedback con score 0 a 10 | 1 a 5, uno por hito, inmutable, texto cifrado |
| Nunca se borra nada | Se borran suscripciones, borradores de vacante, grupos de permisos y, en un restore, todo |
| `vacantes` sin estado | Ciclo de vida completo en la clase `Vacante` |
| 11 transacciones | Más de veinte bloques `db.transaction` |
| Evaluaciones técnicas y patrón State: diseñados, no programados | Implementados: módulo `evaluaciones` (RF21–RF25), con una clase por estado (Parte F bis) |

## Índice

- [Parte A — El sistema en su conjunto](#parte-a--el-sistema-en-su-conjunto)
- [Parte B — Para qué sirve cada artefacto del documento](#parte-b--para-qué-sirve-cada-artefacto-del-documento)
- [Parte C — Cómo leer los diagramas](#parte-c--cómo-leer-los-diagramas-tipos-de-conexiones)
- [Parte D — Modelo de dominio](#parte-d--modelo-de-dominio-objetos-y-sus-relaciones)
- [Parte E — Análisis, seguimiento y el núcleo de ramas](#parte-e--análisis-seguimiento-y-el-núcleo-de-ramas)
- [Parte F — Publicaciones y notificaciones](#parte-f--publicaciones-y-notificaciones)
- [Parte F bis — Evaluaciones técnicas](#parte-f-bis--evaluaciones-técnicas)
- [Parte G — Seguridad, chat, respaldos y lo no construido](#parte-g--seguridad-chat-respaldos-y-lo-no-construido)
- [Parte H — Patrones de diseño aplicados](#parte-h--patrones-de-diseño-aplicados)
- [Parte I — Manejo de datos y consistencia](#parte-i--manejo-de-datos-y-consistencia)
- [Parte J — El viaje completo de una petición](#parte-j--el-viaje-completo-de-una-petición)
- [Parte K — React/Next.js y el diseño para celular](#parte-k--reactnextjs-y-el-diseño-para-celular)
- [Parte L — Machete de preguntas](#parte-l--machete-de-preguntas-del-profesor)
- [Diferencias documento y código](#diferencias-conocidas-documento-y-código)

---

# Parte A — El sistema en su conjunto

## A.1 Qué es JobBranch

Una plataforma web para **gestionar la búsqueda laboral como un pipeline de software**. Cada
postulación es una **rama** (`Application` en el código, `RamaAplicacion` en el documento), que tiene
un estado (`Enviado`, `RRHH`, `Entrevista Técnica`, `Oferta`, `Rechazado`), una **línea de tiempo de
hitos**, y alimenta métricas, recordatorios y notificaciones.

Hay **dos clases de rama**, y esta distinción explica casi todas las reglas nuevas:

| | Rama **publicada** | Rama **externa** |
|---|---|---|
| Origen | Vacante que un Recruiter publicó en JobBranch | Vacante de afuera que el Postulante tipeó |
| `recruiter_usuario_id` | El Recruiter responsable | `null` |
| Quién la trabaja (hitos, feedback, clonar, archivar) | El **Recruiter** responsable | El **Postulante** |
| Qué hace el Postulante | La lee y chatea | Todo |
| Contacto que se muestra | La cuenta del responsable | El contacto tipeado |

Es el **invariante 26**. En el código, "quién trabaja la rama" es
`recruiterUsuarioId ?? usuarioId`.

## A.2 El monorepo

```
job-branch-uai/
├── apps/
│   ├── api/                 ← NestJS 11 (REST + WebSocket), puerto 3001
│   │   ├── src/modules/     ← un directorio por módulo
│   │   ├── src/shared/      ← auth (JWT, guard), crypto, logger, time, uploads, ws
│   │   ├── src/common/      ← PermissionsGuard, @RequiereAccion, ZodValidationPipe
│   │   ├── src/database/    ← esquemas Drizzle y seed
│   │   └── drizzle/         ← migraciones SQL
│   └── web/                 ← Next.js 16 (App Router) + React 19, puerto 3000
├── packages/
│   ├── models/              ← @repo/models: esquemas Zod compartidos (el contrato)
│   ├── typescript-config/
│   └── vitest-config/
├── docs/
├── docker-compose.yml       ← Postgres 17 y servicios (también hay uno en apps/api)
└── turbo.json               ← Turborepo
```

**Regla de oro:** el frontend nunca toca la base; habla con la API por HTTP (y escucha un socket).
`packages/models` define cada forma de dato **una sola vez** y la usan los dos lados (invariante 11).

## A.3 Stack

| Capa | Tecnología | Para qué |
|---|---|---|
| Lenguaje | TypeScript | Tipado en todo el monorepo |
| Monorepo | Turborepo + pnpm | Tareas con caché |
| Frontend | Next.js 16 + React 19 | Rutas por carpeta y UI |
| Estilos | Tailwind CSS 4 + componentes sobre Radix | Diseño responsive |
| Datos en el front | TanStack Query + Axios | Caché, mutaciones, HTTP |
| Formularios | react-hook-form + zodResolver | Validación con los mismos esquemas |
| Gráficos | recharts | Pantalla Analítica |
| Backend | NestJS 11 | Módulos, guards, inyección de dependencias |
| Eventos | `@nestjs/event-emitter` | Eventos de dominio en proceso |
| Tareas | `@nestjs/schedule` | Jobs programados |
| Tiempo real | socket.io | Contador de notificaciones no leídas |
| Email | nodemailer (Mailpit en desarrollo) | Copia por correo |
| ORM | Drizzle | TypeScript a SQL |
| Base | PostgreSQL 17 | Persistencia |
| Seguridad | JWT, bcrypt (10 rounds), SHA-256, AES-256-GCM | Tokens, contraseñas, hash de token, cifrado |
| Testing | Vitest: unit, integración, e2e | `pnpm test`; `pnpm --filter api test:int` y `test:e2e` |

## A.4 Arquitectura en capas

**Backend: hexagonal, organizada por casos de uso.**

```
apps/api/src/modules/<modulo>/
├── presentation/     ← controladores, gateway, filtros de error. Sin SQL.
├── application/      ← casos de uso, listeners, jobs, factories, estrategias
├── domain/           ← entidades, interfaces (puertos), errores, eventos. Sin framework de datos.
└── infrastructure/   ← implementaciones (Drizzle, disco, SMTP)
```

Dependencias: `presentation → application → domain ← infrastructure`. El caso de uso depende de una
**interfaz** (`BranchRepository`); `infrastructure` la implementa. Eso es **inversión de
dependencias**.

**Excepciones reales que conviene conocer (no exagerar la pureza):**

- Los casos de uso de `cv-versions` lanzan excepciones HTTP de Nest (`BadRequestException`, `NotFoundException`,
  `Conflict`).
- `BackupController` usa directamente `DrizzleBackupService`; el módulo no tiene capa `application`.
- `health` es un controlador solo.

**Frontend: capas estrictas.**

```
Componente (features/ o app/) → Hook (hooks/use-*.ts) → Service (services/*.service.ts)
                              → utilities/api.utility.ts → Axios (config/axios.config.ts)
```

## A.5 Mapa de módulos

Catorce módulos en `apps/api/src/modules/`:

| Módulo | Qué hace | Requisitos (según la versión anterior y los specs) |
|---|---|---|
| `auth` | Registro, login, sesiones | RF14 |
| `security` | Matriz de permisos | RF15 |
| `users`, `persona` | Usuario y perfil por rol | RF14, RF15 |
| `cv-versions` | Versiones de CV, carta, Perfil de Salida | RF01, RF16 |
| `branches` | Ramas, hitos, feedback, reasignar, reactivar | RF02–RF04, RF07–RF09, RF12 |
| `analytics` | Métricas | RF06, RF10, RF11 |
| `followup` | Anti-ghosting | RF05, RF13 |
| `publicaciones` | Vacantes publicadas y suscripciones | RF26, RF27 |
| `notificaciones` | Centro de notificaciones | RF28–RF30 |
| `evaluaciones` | Banco de tests y evaluaciones técnicas | RF21–RF25 |
| `chat` | Mensajes por rama | fuera del alcance del documento que rige (ADR-0103) |
| `backup` | Respaldo y restauración | no está en el documento (ADR-0103) |
| `health` | Estado | — |

> **Cuidado con la palabra "iteración".** La versión anterior llama "Iteración 1" a análisis y
> seguimiento, e "Iteración 2" a publicaciones y notificaciones. Los specs del equipo llaman
> **Iteración 1 = A + B + C** del documento (núcleo, pipeline, analítica) e **Iteración 2 = D**
> (evaluaciones). Publicaciones y notificaciones entraron con su propio spec, a partir de un anexo.
> En el examen, nombrar el **módulo o requisito**, no solo el número de iteración.

---

# Parte B — Para qué sirve cada artefacto del documento

| Artefacto | Qué es | Para qué sirve | Ejemplo |
|---|---|---|---|
| **RF** | **Qué** debe hacer el sistema, sin decir cómo | Contrato; todo se traza a un RF | Heatmap de tecnologías |
| **Ficha técnica de RF** | Nombre, descripción, reglas, flujo básico y alternativos | Que el RF sea verificable | Ficha de publicación de vacantes |
| **Regla de negocio** | Restricción que el código debe respetar | Se valida en dominio o casos de uso y se testea | "Máximo 5 suscripciones activas" |
| **CU** | Interacción actor y sistema con un objetivo | Quién hace qué y qué responde | CU-13 anti-ghosting (actor: **Sistema**) |
| **Relaciones de CU** | `<<include>>` (siempre), `<<extend>>` (condicional), generalización | Reusar flujos | Publicar incluye notificar |
| **Matriz de trazabilidad** | RF, CU e iteración | Que nada quede sin cubrir | |
| **Prototipos de IU** | Bocetos de pantallas | Alinear antes de programar | Centro de Notificaciones |
| **Modelo de dominio** | Objetos del problema y relaciones, sin pensar en tablas | Lenguaje común | |
| **Robustez (ICONIX)** | `<<boundary>>`, `<<control>>`, `<<entity>>` | Puente entre requisitos y diseño | |
| **Dominio actualizado** | El dominio más atributos, métodos y multiplicidades | Refinar con lo aprendido | |
| **Secuencia** | Mensajes en el tiempo para un flujo | Diseñar la colaboración | Emitir notificación con Strategy |
| **Diagrama de clases** | Clases, métodos, relaciones | Plano del código | |
| **Código** | Implementación | Evidencia de que el RF está cumplido | |
| **Entidad-Relación** | Tablas, PK, FK, cardinalidad | Cómo se persiste | |
| **Hoja de seguimiento** | Fecha, autor, cambio | Trazabilidad del equipo | |

```
RF (qué) → CU (quién/cuándo) → Robustez (dónde vive cada cosa) → Secuencia (cómo colaboran)
                                        → Clases (estructura) → Código → ER (persistencia)
```

**Pregunta útil:** *¿Qué hacen cuando el documento se contradice?* Manda el **diagrama de clases**
(19.13), por ser el último refinamiento de la cadena ICONIX; lo que no dibuja se toma del modelo de
datos, las secuencias y el diagrama de métodos; la figura que contradice se anota como errata
(ADR-0101).

---

# Parte C — Cómo leer los diagramas: tipos de conexiones

## C.1 Modelo de dominio y diagrama de clases

| Conexión | Dibujo | Significado | Ejemplo en JobBranch |
|---|---|---|---|
| **Asociación** | `─────` | Se conocen | `Usuario ── Persona` |
| **Asociación dirigida** | `─────▶` | Solo un lado navega | `Application ──▶ CvVersion` (`cvVersionId`); `Accion ──▶ Formulario` |
| **Agregación** | `◇────` | "tiene", débil: la parte vive sola | `Persona ◇── ComponentePermiso` (los grupos son compartidos entre personas) |
| **Composición** | `◆────` | "se compone de", fuerte | `Application ◆── Hito` |
| **Herencia** | `──▷` (triángulo hueco) | "es un" | `GrupoPermisos` y `Accion` heredan de `ComponentePermiso` |
| **Dependencia** | `- - ▶` | Usa puntualmente | Un caso de uso usa `EventEmitter2` |
| **Realización** | `- - ▷` | Implementa una interfaz | `EstrategiaEmail` realiza `EstrategiaNotificacion` |
| **Abstracta** | cursiva o `{abstract}` | No se instancia | `ComponentePermiso` |

### Multiplicidad

| Notación | Significa | Ejemplo real |
|---|---|---|
| `1` | exactamente uno | Cada `Application` tiene 1 `Vacante` |
| `0..1` | opcional | `Hito` tiene 0..1 `Feedback` |
| `0..*` | cero o muchos | `Usuario` tiene 0..* `Sesion` |
| `1..*` | al menos uno | `Persona` tiene 1..* raíces de permiso; `Application` 1..* hitos |

`Usuario (1) ──── (0..*) Sesion` se lee: un Usuario tiene cero o más sesiones; cada Sesion es de
exactamente un Usuario.

**Ejemplo integrado:**

```
Usuario (1) ── (1) Persona ──▶ (1..*) ComponentePermiso      [tabla persona_componentes]
   │                                   △
   ├── (0..*) Sesion              ┌────┴────┐
   ├── (0..*) CvVersion      GrupoPermisos  Accion
   ├── (0..*) Application          ◇── (0..*) ComponentePermiso
   │        ├──▶ Vacante (1) ──▶ Empresa (0..1 si es borrador)
   │        ├──▶ CvVersion (1)
   │        ├──◆ (1..*) Hito ──── (0..1) Feedback
   │        └── (0..*) Recordatorio
   ├── (0..*) Suscripcion            (Postulante)
   ├── (0..*) Vacante publicada      (Recruiter)
   └── (0..*) Notificacion
```

## C.2 Diagrama de actividad

| Símbolo | Significado |
|---|---|
| Inicio y fin | Principio y final del flujo |
| Rectángulo redondeado | Acción |
| Rombo | Decisión |
| Barra gruesa | Fork / join (paralelismo) |
| Swimlane | Quién es responsable |

Las flechas indican orden temporal. Ejemplo (publicar una vacante):
`completar formulario → ¿datos completos y fecha futura? (sí) → guardar Publicada → avisar a los
suscriptores que coinciden`; `(no) → mostrar errores`.

## C.3 Diagrama de estados

Para entidades con ciclo de vida: estados, transiciones con evento y **guardas** entre corchetes.

```
Vacante:  [*] → Borrador ──publicar [completa y fecha futura]──▶ Publicada ⇄ Pausada
          Publicada | Pausada ──pasó la fecha──▶ Vencida ──renovar──▶ Publicada
          Publicada | Pausada | Vencida ──cerrar──▶ Cerrada        Borrador ──descartar──▶ [*]

Notificacion:  Pendiente → Entregada ⇄ Leída ;  Entregada | Leída → Archivada
               Pendiente → Cancelada
```

El semáforo anti-ghosting `ok | warn | critical` **no es un estado guardado**: se calcula al leer
según los días sin cambios.

## C.4 Casos de uso

Elipse = caso de uso; figura = actor (Postulante, Recruiter, Administrador, Sistema); rectángulo =
frontera; `<<include>>` siempre ocurre; `<<extend>>` es condicional; triángulo = generalización.

## C.5 Robustez ICONIX

```
<<boundary>>  →  <<control>>  →  <<entity>>
```

En el código: `boundary` = `presentation/` y componentes React; `control` =
`application/use-cases/`; `entity` = `domain/` y tablas. La versión anterior menciona una regla de
"1/3 de cada estereotipo" (sin verificar).

## C.6 Secuencia

Participantes con línea de vida, activaciones, flecha sólida = llamada, discontinua = retorno,
`alt` / `opt` / `loop` = bloques. Se lee de arriba hacia abajo.

**Alta de una rama externa, con nombres reales:**

```
CreateBranchDialog → useCreateApplication → applications_service.create → POST /branches
 → JwtAuthGuard → PermissionsGuard (branch.create)
 → BranchesController (ZodValidationPipe)
 → CreateBranchUseCase → BranchRepository (interfaz) → DrizzleBranchRepository.create
      db.transaction: exigirCvUtilizable → findOrCreateEmpresa → crearVacanteExterna
                      → insertarRama (applications + hito "Postulación")
 ← Application ← pantalla (invalida las consultas derivadas)
```

## C.7 Entidad-Relación

Rectángulo = tabla; PK = `id uuid` en casi todas; FK = referencia; CHECK y UNIQUE = restricciones.

---

# Parte D — Modelo de dominio: objetos y sus relaciones

## D.1 Entidades y dónde viven

| Objeto | Clase o esquema | Tabla | Módulo |
|---|---|---|---|
| Usuario | clase `Usuario` + `usuarioSchema` | `usuarios` | `users` |
| Persona (postulante, recruiter, administrador) | `personaSchema` (unión discriminada por `tipo`) | `personas` | `persona` |
| Sesion | clase `Sesion` | `sesiones` | `auth` |
| ComponentePermiso, GrupoPermisos, Accion | clases | `componentes`, `persona_componentes` | `security` |
| Modulo, Formulario | clases | `modulos`, `formularios` | `security` |
| Rama | `applicationSchema` | `applications` | `branches` |
| Hito | `hitoSchema` | `hitos` | `branches` |
| Feedback | `feedbackSchema` | `feedback` | `branches` |
| Versión de CV | `cvVersionSchema` | `cv_versions` | `cv-versions` |
| Vacante | clase `Vacante` + `vacanteSchema` | `vacantes` | `publicaciones` |
| Empresa | `empresaSchema` | `empresas` | sin pantalla; se busca o crea por nombre |
| Suscripcion y coincidencias | clase `Suscripcion` | `suscripciones`, `suscripcion_coincidencias` | `publicaciones` |
| Notificacion y preferencia | clase `Notificacion` + esquemas | `notificaciones`, `preferencias_notificacion` | `notificaciones` |
| Recordatorio | `recordatorioSchema` | `recordatorios` | `followup` |
| Conversación y mensaje | `messageSchema` | `conversaciones`, `mensajes` | `chat` |
| PlantillaTest, Pregunta, OpcionRespuesta | clases + `plantillaTestSchema` | `plantillas_test`, `preguntas`, `opciones_respuesta` | `evaluaciones` |
| EvaluacionTecnica | clase `EvaluacionTecnica` + una clase por estado | `evaluaciones_tecnicas` | `evaluaciones` |
| RespuestaCandidato, CorreccionManual | clases | `respuestas_candidato`, `correcciones_manuales` | `evaluaciones` |
| ResultadoTecnologia | clase `ResultadoTecnologia` | `resultados_tecnologia` | `evaluaciones` |

Son **27 tablas**.

> **Ojo con la herencia de Persona.** `persona/domain/persona.ts` declara `Persona` abstracta con
> `Recruiter`, `Postulante` y `Administrador`, pero **ningún archivo las importa**: lo que circula es
> la unión discriminada de Zod. No las presentes como ejemplo vivo de polimorfismo; el ejemplo vivo
> de herencia es `ComponentePermiso`.

## D.2 Relaciones (invariantes 1 y 12)

```
Usuario 1 ── 1 Persona
Usuario 1 ── 0..* Sesion
Usuario(Postulante) 1 ── 0..* CvVersion, Application, Suscripcion
Usuario(Recruiter)  1 ── 0..* Vacante
Usuario 1 ── 0..* Notificacion, PreferenciaNotificacion

Empresa 1 ── 0..* Vacante            (solo un Borrador puede no tener Empresa)
Vacante 1 ── 0..* Application
CvVersion 1 ── 0..* Application      (la versión usada al postular)
CvVersion 0..1 ──▶ Vacante           (snapshot_vacante_id)
Application 1 ── 1..* Hito 1 ── 0..1 Feedback
Application 1 ── 0..* Recordatorio
Application 1 ── 0..1 Conversacion 1 ── 0..* Mensaje

PlantillaTest 1 ── 0..* Pregunta 1 ── 0..* OpcionRespuesta   (opciones: solo opción múltiple)
PlantillaTest 1 ── 0..* EvaluacionTecnica
Application(publicada) 1 ── 0..* EvaluacionTecnica
EvaluacionTecnica 1 ── 0..1 Recordatorio
EvaluacionTecnica 1 ── 0..* RespuestaCandidato 1 ── 0..1 CorreccionManual
EvaluacionTecnica 1 ── 0..* ResultadoTecnologia              (uno por tecnología)

Persona * ── 1..* ComponentePermiso  (raíces; nunca cero)
ComponentePermiso 0..1 ── 0..* ComponentePermiso   (un solo padre)
Accion * ── 1 Formulario * ── 1 Modulo
```

**Notas:**

1. "Rama" = `Application` = tabla `applications`, servida por `/branches`. Los `ramaId` son
   `applications.id`.
2. **No hay tabla `recruiters`.** En una rama publicada el responsable es un `Usuario`
   (`applications.recruiter_usuario_id`). En una externa el contacto son tres columnas de texto
   (`recruiter_name`, `recruiter_linkedin`, `recruiter_email`).
3. Las vacantes externas y publicadas **comparten tabla** (ADR-0104): sin `recruiter_usuario_id` y
   sin `estado` = externa. Un CHECK ata las dos columnas.
4. No hay `relations()` de Drizzle: hay `references()` y los joins se escriben a mano.
5. `Modulo` y `Formulario` **no son nodos del árbol** de permisos; agrupan acciones.

## D.3 Máquinas de estados

| Entidad | Estados | Dónde se valida |
|---|---|---|
| Rama | `Enviado, RRHH, Entrevista Técnica, Oferta, Rechazado` (+ flag `archived`) | `TERMINAL_STATUSES` = `Oferta`, `Rechazado`; `AddHitoUseCase` y el repositorio |
| Versión de CV | `borrador → disponible ⇄ seleccionado_salida → archivado → disponible` | casos de uso de `cv-versions` |
| Vacante | `Borrador, Publicada, Pausada, Vencida, Cerrada` | métodos de la clase `Vacante` |
| Suscripcion | `Activa ⇄ Pausada` (y se puede eliminar) | clase `Suscripcion` |
| Notificacion | `Pendiente, Entregada, Leída, Archivada, Cancelada` | clase `Notificacion` |
| Email de una notificación | `Pendiente, Enviado, Fallido, Omitido` (aparte del estado) | job de emails |
| Recordatorio | `pendiente, notificado, resuelto` (`notificado` lo escribe el aviso de la fecha límite de una evaluación; el seguimiento no) | `followup.utils.ts`; `reclamarRecordatorios` |
| PlantillaTest | Borrador, Activa, Archivada (`activa` más la fecha de publicación) | clase `PlantillaTest` |
| EvaluacionTecnica | `Asignada, EnCurso, Entregada, CorreccionAutomatica, PendienteRevision, Corregida, Vencida, Archivada` | una clase por estado (patrón State) |

**Sobre el orden de etapas:** no se impone. `PIPELINE_STAGES` es el orden de las columnas en pantalla;
se puede pasar de `Enviado` directo a `Entrevista Técnica`. Lo único que se bloquea es escribir en una
rama terminal o archivada.

---

# Parte E — Análisis, seguimiento y el núcleo de ramas

## E.1 Dónde vive cada cosa

| Funcionalidad | Dónde |
|---|---|
| Heatmap (RF10) | `analytics/application/use-cases/get-tech-heatmap.use-case.ts` + `foldTechHeatmap` |
| ROI de perfil (RF11) | `get-profile-roi.use-case.ts` + `foldProfileRoi` |
| Embudo, brechas, fuentes, totales (RF06) | `get-conversion`, `get-skill-gaps`, `get-source-distribution`, `get-user-stats` |
| Endpoint | `GET /analytics/overview` (`AnalyticsController`) |
| Anti-ghosting (RF05, RF13) | `modules/followup/` |
| Endpoints de seguimiento | `GET /followup`, `POST /followup/:ramaId/done` |
| Pantallas | `apps/web/features/analytics/`, `features/followup/`, `features/dashboard/` |
| Contratos | `packages/models/src/schemas/metrics.schema.ts`, `followup.schema.ts` |

## E.2 Analítica (modelo de lectura separado)

```
GET /analytics/overview  (JwtAuthGuard + PermissionsGuard, analytics.overview)
   → Promise.all de 6 casos de uso
   → cada uno: AnalyticsReadRepository.findApplicationsByUser(userId)   (solo lectura)
   → función pura en application/analytics.folds.ts
   → AnalyticsOverview { conversion, roi, heatmap, gaps, sources, stats }
```

**Punto de examen:** los casos de uso no escriben; leen filas y delegan el cálculo en **funciones
puras** (`fold*`), que se testean sin base. El módulo tiene su propio repositorio de lectura,
independiente de `branches` (una forma liviana de separar lecturas de escrituras, al estilo CQRS).

**Alcance:** un Postulante ve sus ramas; un Recruiter, las que tiene asignadas. Las archivadas
cuentan. Las habilidades faltantes del Feedback solo se leen de ramas que quien consulta trabaja.

| Métrica | Fórmula real |
|---|---|
| Heatmap | Por tecnología: `applications`, `rejections` (estado `Rechazado`), `advances` (estado `Entrevista Técnica`, `RRHH` u `Oferta`) y, aparte, `testsPassed` y `testsFailed` de las evaluaciones corregidas. No distingue mayúsculas ni espacios en los extremos; muestra la primera forma escrita y cuenta las ramas una vez. Se descartan las que no tienen avances, rechazos ni tests, se ordena por rechazos y quedan 10 |
| ROI | Por versión de CV **usada**: `entrevistas / aplicaciones`; entrevista = alcanzó `Entrevista Técnica` o aprobó una evaluación, una vez por rama (`database/entrevista-obtenida.ts`, la misma condición en todas las pantallas). Incluye el nombre del postulante. Orden descendente |
| Embudo | Etapas `Enviado, RRHH, Entrevista Técnica, Oferta`; una rama "alcanzó" una etapa si es su estado o el de algún hito |
| Brechas | Unión de las habilidades faltantes del Feedback y las tecnologías de ramas rechazadas que se rechazan más de lo que avanzan. El último test de cada Postulante manda sobre ambas: si aprobó, no es brecha suya; si desaprobó, es brecha marcada como **medida** (`measured`). No distingue mayúsculas; cuenta una vez por rama |
| Fuentes | Cantidad por `source` (sin dato: `Otro`) |
| Totales | `roiGlobal = entrevistas / total` y la lista de brechas |

Las métricas **no se guardan**: se recalculan en cada pedido. La función `heatmapScore` existe pero no
viaja en la respuesta. El criterio "menos de 3 segundos" está sin verificar. Como cada caso de uso
lee por su cuenta, hay lecturas repetidas: no digas que son "dos consultas".

## E.3 Anti-ghosting

**Hoy hay un job programado** (antes se generaba al abrir la pantalla).

```
RecordatoriosJob  @Cron("0 8 * * *", America/Argentina/Buenos_Aires)
 → GenerarRecordatoriosDiariosUseCase
     ramas activas (ni archivadas ni terminales) con días sin cambios ≥ warn
     por cada una (try/catch: una falla no frena al resto):
        ¿silenciada por "Hecho"?  → saltar
        si no hay recordatorio o estaba resuelto → upsert "pendiente"
        emite recordatorio.pendiente
 → RecordatorioPendienteListener → EmitirNotificacionUseCase   (RECORDATORIO_SEGUIMIENTO)
```

- **Umbrales:** `FOLLOWUP_WARN_DAYS` = 7 y `FOLLOWUP_CRITICAL_DAYS` = 15 (token
  `FOLLOWUP_THRESHOLDS`). No hay parámetro en la consulta.
- **Fechas:** los días se cuentan entre la fecha de la última actualización y la de hoy, ambas en
  hora de Argentina (`hoyArgentina`).
- **Lectura:** `GET /followup` → `ListFollowupsUseCase`, que **solo lee**.
- **Alcance por rol:** las ramas que uno trabaja. Recruiter: las publicadas que tiene asignadas.
  Postulante: sus externas.
- **Contacto:** en una publicada, el Recruiter le escribe al Postulante; en una externa, el
  Postulante usa el contacto tipeado (puede no haber).
- **"Hecho":** `POST /followup/:ramaId/done` → `MarkFollowupDoneUseCase`; solo lo puede hacer quien
  trabaja la rama. Silencia un período de advertencia, salvo que un movimiento posterior termine el
  silencio (`estaSilenciada`).
- **Upsert:** en transacción, con bloqueo (`FOR UPDATE`) de la rama, para que el job y un clic no
  inserten dos veces. No hay constraint UNIQUE porque una rama puede tener muchos recordatorios.
- **Aviso único por período:** la clave del evento es `ramaId:lastUpdated`, así que aunque el job
  corra todos los días, se notifica una vez hasta que la rama se mueva.
- **Evaluaciones:** asignar, entregar y corregir cuentan como actividad de la rama; un vencimiento no.
  El seguimiento ignora los recordatorios que son de una evaluación.
- **Plantillas:** `features/followup/followup-templates.ts`, distintas según a quién se escribe; se
  abren con `mailto:` en el programa de correo del usuario.

## E.4 Las dos clases de rama: quién hace qué

**Cómo nace una rama:**

| Acción | Quién | Endpoint | Caso de uso |
|---|---|---|---|
| Alta externa | Postulante | `POST /branches` | `CreateBranchUseCase` |
| Postularse a publicada | Postulante | `POST /vacantes/:id/postulaciones` | `PostularseUseCase` |
| Elegir candidato | Recruiter dueño de la vacante | `POST /vacantes/:id/candidatos` | `AgregarCandidatoUseCase` |
| Clonar | Quien trabaja la rama | `POST /branches/:id/clone` | `CloneBranchUseCase` |

**Postularse (flujo clave):**

```
PostulacionesController (vacante.apply) → PostularseUseCase
 → BranchRepository.crearDesdeVacante  (una transacción)
     bloquea la fila de la vacante (FOR UPDATE)
     validarPostulacion (domain/postulacion.ts), en este orden:
        1. ¿ya tiene una rama no archivada en esa vacante?  PostulacionDuplicadaError
        2. ¿la vacante admite ramas (Publicada y vigente)?  VacanteNoAdmiteRamasError
        3. ¿el CV es disponible o seleccionado_salida?      CvNoDisponibleError
     inserta la rama (Enviado, source "JobBranch", responsable = quien publicó)
     hito "Postulación" + hito "Asignación de responsable" emitido por SYSTEM
```

- Elegir candidato usa el **Perfil de Salida** del Postulante; si no tiene, `SinPerfilSalidaError`.
- Clonar: publicada → otra vacante publicada propia; externa → otra empresa y puesto. El clon externo
  no copia notas, salario, contacto ni hitos.
- Los errores llevan un `codigo` y `PostulacionErrorFilter` los convierte en HTTP (404, 400 o 409).

**Privacidad entre las partes (invariante 25):** el Recruiter nunca recibe `notes`, `salary` ni las
observaciones que escribió el Postulante; el Postulante no recibe las que escribió un Recruiter o
Administrador. Las automáticas y las de "Asignación de responsable" las leen ambos. La regla está en
`branches/domain/visibilidad-hito.ts` (`puedeLeer`).

## E.5 Hitos auditados

| Campo | Qué es |
|---|---|
| `tipo` | `Postulación, RRHH, Entrevista Técnica, Oferta, Candidato Rechazado, Archivo, Asignación de responsable, Reactivación` y los de una evaluación: `Evaluación asignada`, `entregada`, `corregida` y `vencida` |
| `date` | Fecha de ejecución que elige quien registra |
| `registradoEn` | Hora del servidor (`clock_timestamp()`); ordena la línea de tiempo |
| `emisor` | Usuario, o `SYSTEM` si `autor_id` es null |
| `status` | Estado de la rama después del hito |
| `observaciones`, `daysInStage`, `fechaRecordatorioFollowUp` | Opcionales (rechazo exige observaciones) |

A mano solo se registran cuatro tipos, y `ESTADO_DE_HITO` deduce el estado:
`Candidato Rechazado → Rechazado`, los demás al estado del mismo nombre.

```
POST /branches/:id/hitos
 → AddHitoUseCase: ¿la trabajo? ¿archivada? ¿terminal?  → calcula daysInStage
 → repositorio (transacción): PRIMERO update de la rama (bloquea y revalida), DESPUÉS insert del hito
 → emite hito.created  (recién después de persistir)
```

En todo el repositorio de ramas los hitos solo se insertan y leen: la línea de tiempo no se edita.
(La restauración de un backup sí reemplaza tablas enteras.)

## E.6 Archivar, reasignar y reactivar

| Operación | Quién | Qué hace |
|---|---|---|
| Archivar `POST /branches/:id/archive` | Quien trabaja la rama | Pide `motivo`; pone `archived=true`; **conserva el estado**; hito `Archivo` |
| Reasignar `POST /admin/branches/:id/reassign` | Administrador | Solo publicadas no archivadas; nuevo Recruiter distinto; hito `Asignación de responsable` ("De X a Y") |
| Reactivar `POST /admin/branches/:id/reactivate` | Administrador | Quita el flag; hito `Reactivación`; respeta que no haya otra rama activa en la misma vacante |

**Escrituras que pierden una carrera:** hito, feedback, archivar, reasignar y reactivar repiten la
condición al escribir. Si otra petición ganó, el caso de uso relee la rama y responde `409` según lo
que pasó a ser: `POSTULACION_ARCHIVADA`, `POSTULACION_FINALIZADA` (hito), `POSTULACION_ACTIVA`
(reactivar) o `POSTULACION_MODIFICADA` (reasignar, si cambió el responsable). Responde `404` solo si
la rama ya no existe para quien la pide.

La vacante conserva a quien la publicó aunque la rama cambie de responsable. El Administrador tiene su
pantalla (`/admin/ramas`, `GET /admin/branches`), que **no muestra notas, textos ni línea de tiempo**.

**Por qué el flag y no un estado:** una rama rechazada y archivada tiene que seguir contando como
rechazo en el heatmap y las brechas.

## E.7 Versiones de CV y cifrado en la aplicación

Endpoints: `GET` y `POST /cv-versions`, `PATCH /cv-versions/:id`, `POST :id/file`, `GET :id/file`,
`POST :id/output`, `POST :id/archive`, `POST :id/unarchive`, `PATCH :id/snapshot-vacante`.

- Archivo PDF o DOCX de hasta 10 MB; con archivo pasa de `borrador` a `disponible` (invariantes 5 y 6).
- A lo sumo **un Perfil de Salida** por Postulante (transacción).
- **Congelado (invariante 27):** desde la primera rama no se puede cambiar nombre, carta ni archivo
  (`CV_EN_USO`); foco y etiquetas sí.
- La carta de presentación es un texto opcional de la versión.

**Cifrado (ADR-0102):** `shared/crypto/cipher.ts`, clase `Cipher`, **AES-256-GCM** con clave
`ENCRYPTION_KEY` (32 bytes en base64, sin valor por defecto). Formato guardado:
`version | iv (12) | tag (16) | texto cifrado`. `CryptoModule` es global y la construye por factory.

| Cifrado | En claro |
|---|---|
| Archivo del CV, carta de presentación, fortalezas, debilidades y veredicto del Feedback | Puntajes y habilidades faltantes (analítica los lee), observaciones de hitos, mensajes de chat |

**Por qué en la aplicación y no en la base:** así también quedan ilegibles en un volcado y en los
backups JSON. **Costos:** perder la clave es perder los datos, y no se puede buscar en SQL sobre esas
columnas.

## E.8 Feedback

`GET` y `POST /branches/:id/hitos/:hitoId/feedback`.

- Solo sobre un hito `RRHH` o `Entrevista Técnica` (`hitoEvaluativoSchema`).
- Puntajes técnico y cultural de **1 a 5**, fortalezas, debilidades, veredicto, habilidades faltantes.
- **Uno por hito e inmutable** (UNIQUE en `hito_id`, `FeedbackExistenteError`).
- Solo lo ve quien trabaja la rama. En una publicada el Postulante ni se entera de que existe
  (`tieneFeedback` le llega en `false`).

---

# Parte F — Publicaciones y notificaciones

## F.1 Estado: implementadas

| Qué | Dónde |
|---|---|
| Vacantes publicadas y suscripciones | `modules/publicaciones/` |
| Centro de notificaciones y preferencias | `modules/notificaciones/` |
| Pantallas | La lista de pantallas está en [`MANUAL-USUARIO.md`](./MANUAL-USUARIO.md) §5 |

## F.2 La Vacante: entidad rica con ciclo de vida

`publicaciones/domain/vacante.ts`. El estado vive en la entidad y cada transición es un método:

```
static borrador() / hidratar()
editar · publicar · pausar · reanudar · renovar · cerrar · descartarBorrador · admiteRamas
private exigirEstado(permitidos, accion)  → TransicionVacanteInvalidaError
```

- Publicar exige empresa, descripción, tecnologías, modalidad, seniority y fecha futura.
- Solo un `Borrador` se edita o descarta (el descarte borra la fila).
- **Vencida se calcula al leer** (`hidratar`) y además un job la registra:
  `ExpirarVacantesJob`, `@Cron("5 0 * * *")` y también al arrancar la aplicación.
- La fecha de vencimiento es el **último día** que admite postulaciones, en hora argentina.
- Cerrar con ramas activas pide confirmación (`RamasActivasError`).
- **Concurrencia optimista:** se guarda con `WHERE estado = estadoPersistido`; si alguien la cambió,
  falla la transición.

Endpoints: `GET /vacantes`, `/vacantes/mias`, `/vacantes/alcance` (solo una cantidad),
`/vacantes/:id`, `POST /vacantes`, `PATCH` y `DELETE /vacantes/:id`, `POST :id/pausar`,
`reanudar`, `renovar`, `cerrar`.

**Esto NO es el patrón State del GoF:** no hay una clase por estado. Es una **máquina de estados con
guardas dentro de la entidad**.

## F.3 Suscripciones (alertas)

`publicaciones/domain/suscripcion.ts`: `crear, editar, pausar, activar, coincidirCon,
mismosCriterios`.

- Al menos una tecnología de un **catálogo fijo** (`TECNOLOGIAS`), así ambos lados comparan por
  igualdad; modalidad y seniority opcionales (null = cualquiera).
- Coincide si comparte al menos una tecnología y cumple lo que se haya especificado.
- Máximo 5 activas y sin duplicados (invariante 22).
- **Concurrencia:** el repositorio bloquea la fila del usuario y ejecuta la regla del dominio dentro
  de la transacción, para que dos pedidos simultáneos no superen el límite.
- Endpoints: `GET /suscripciones`, `GET /suscripciones/coincidencias`, `POST`, `PATCH` y `DELETE
  :id`, `POST :id/pausar`, `:id/activar`.

## F.4 De un hecho a una notificación

```
Algo pasa (caso de uso o job) → persiste → emite evento de dominio
   → Listener (@OnEvent)         decide a QUIÉN y redacta
   → EmitirNotificacionUseCase   ¿el rol recibe ese tipo y lo tiene habilitado?  si no: "omitida"
        Notificacion.emitir()  → repositorio.agregar()   ¿ya existía?  "duplicada"
   → ServicioNotificaciones.despachar()
        ¿el origen sigue existiendo?  si no: cancelar()
        por cada EstrategiaNotificacion que aplica: entregar()
```

| Tipo | Lo dispara | Listener |
|---|---|---|
| `NUEVA_VACANTE` | `vacante.publicada` | `VacantePublicadaListener` → `NotificarNuevaVacanteUseCase` |
| `CAMBIO_ESTADO_RAMA` | `hito.created` (si cambió el estado), `branch.archived`, `branch.reassigned`, `branch.reactivated` | `CambioEstadoRamaListener` |
| `RECORDATORIO_SEGUIMIENTO` | `recordatorio.pendiente` | `RecordatorioPendienteListener` |
| `MENSAJE_RECIBIDO` | `mensaje.enviado` (sin el texto) | `MensajeEnviadoListener` |
| `EVALUACION_PENDIENTE` | `evaluacion.asignada`, `evaluacion.por-vencer` (al Postulante); `evaluacion.por-corregir` (al Recruiter) | `EvaluacionListener` |
| `RESULTADO_EVALUACION` | `evaluacion.corregida` (a las partes, salvo quien dio el veredicto); `evaluacion.vencida` (al Recruiter) | `EvaluacionListener` |

Además, `persona.created` crea las preferencias por defecto (`PersonaCreatedListener`).

- Quien hizo el cambio no se notifica: se avisa a la otra parte.
- **Primera publicación únicamente** (invariante 21): reanudar o renovar no avisa.
- Una vacante que coincide con varias suscripciones de la misma persona genera **una** notificación.
- **Idempotencia (invariante 24):** UNIQUE `(usuario_id, tipo, clave_evento)`.

## F.5 Strategy: los canales de entrega

```ts
// notificaciones/application/estrategias/estrategia-notificacion.ts
export interface EstrategiaNotificacion {
  aplica(preferencia: PreferenciaNotificacion): boolean;
  entregar(notificacion: Notificacion): Promise<void>;
}
```

| Clase | `aplica` | `entregar` |
|---|---|---|
| `EstrategiaInApp` | siempre | marca `Entregada`, guarda y avisa la cantidad de no leídas por `CanalTiempoReal` |
| `EstrategiaEmail` | si `recibirEmail` | **solo agenda** el correo (15 min de demora para mensajes) |

- **Contexto del patrón:** `ServicioNotificaciones`, que recorre sus estrategias sin conocer los
  detalles. El orden es `[email, inApp]` a propósito: in-app saca la notificación de `Pendiente`, y
  solo las pendientes se reintentan tras una caída.
- **Precisión:** el servicio recibe las dos clases concretas en el constructor. Agregar un canal es
  escribir una clase nueva y sumarla a ese arreglo; no es un registro automático.
- **Por qué Strategy:** los canales tienen la misma firma y distinto algoritmo; el caso de uso decide
  a quién y qué, no cómo.

## F.6 Preferencias y confiabilidad

- Por defecto: habilitadas, sin email. El recordatorio de seguimiento del Recruiter es **obligatorio**.
- Tipos por rol (`TIPOS_POR_ROL`): Postulante 6, Recruiter 5 (no recibe `NUEVA_VACANTE`),
  Administrador ninguno.
- In-app es obligatorio; el email es una copia y su resultado no cambia el estado (invariante 23).
- **Emails:** `EnviarEmailsPendientesUseCase`, lotes de 50, reintentos al minuto y a los 5 minutos; el
  tercer fallo queda `Fallido`. Si el mensaje ya se leyó, `Omitido`.
- **Recuperación:** `DespacharPendientesJob` corre cada minuto; reanuda despachos colgados y vacantes
  no notificadas (`ReanudarDespachosUseCase`).
- Puertos: `EnviadorEmail` (→ `NodemailerEnviadorEmail`) y `CanalTiempoReal` (→
  `NotificacionesGateway`).

## F.7 Tiempo real

`NotificacionesGateway` autentica el token, exige Sesion viva y el permiso
`notificacion.countUnread`, y vuelve a comprobarlo antes de cada envío. El evento
`notificaciones:cambio` lleva **solo la cantidad**; las listas se vuelven a pedir por HTTP. Si el
socket falla, la web consulta el contador cada 60 segundos.

Endpoints: `GET /notificaciones`, `GET /notificaciones/no-leidas`, `POST /notificaciones/leer-todas`,
`POST /notificaciones/:id/abrir`, `:id/no-leida`, `:id/archivar`; `GET` y `PUT
/preferencias-notificacion`, `POST /preferencias-notificacion/restablecer`. Abrir marca como leída e
informa si el destino es `accesible` para esa persona.

---

# Parte F bis — Evaluaciones técnicas

## F bis.1 Qué hace

Un Recruiter arma **plantillas de test** en un banco que comparten todos, y asigna una a una rama
publicada con una fecha límite. El Postulante tiene **un solo intento cronometrado por el servidor**.
La opción múltiple se corrige sola; el código **no se ejecuta**: lo puntúa el Recruiter responsable
contra una rúbrica. El veredicto es inmutable y el resultado por tecnología alimenta las métricas.

| Qué | Dónde (`modules/evaluaciones/`) |
|---|---|
| Banco de tests | `domain/plantilla-test.ts`, `pregunta.ts`; puerto `CatalogoPlantillas` |
| Evaluación | `domain/evaluacion-tecnica.ts`, `respuesta-candidato.ts`, `correccion-manual.ts`; puerto `RepositorioEvaluaciones` |
| Estados | `domain/estado-evaluacion.ts` (patrón State) |
| Resultado por tecnología | `domain/resultado-tecnologia.ts`; puerto `RepositorioResultados` |
| Job | `EvaluacionesJob`, cada minuto |
| Endpoints | `/plantillas` y `/evaluaciones` (la tabla está en [`apps/api/README.md`](../apps/api/README.md)) |

## F bis.2 Plantillas

```
Borrador ──publicar──▶ Activa ──archivar──▶ Archivada
                         │ derivar (clonarVersion)
                         └──▶ Borrador de la versión siguiente
```

- Publicar exige al menos una pregunta, al menos una tecnología y un corte no mayor que el total;
  cada pregunta de opción múltiple, dos opciones o más y **una sola correcta**; cada una de código,
  lenguaje y rúbrica.
- Una plantilla **ya asignada no se edita**: se deriva una versión. Al publicarla se archiva la que
  estaba activa (una sola activa por familia; lo garantiza un índice único parcial).
- Las tecnologías salen del mismo catálogo que las Vacantes: se ofrecen las plantillas activas que
  comparten al menos una con la vacante de la rama.

## F bis.3 El ciclo de vida (patrón State)

```
Asignada → EnCurso → Entregada → CorreccionAutomatica → PendienteRevision → Corregida
CorreccionAutomatica → Corregida       (no hay código respondido)
Asignada → Vencida                     (pasó la fecha límite sin iniciarse)
cualquier estado → Archivada           (se archiva la rama)
cualquier estado sin terminar → Archivada   (la rama llega a Oferta o Rechazado)
```

- `EstadoEvaluacion` **rechaza por defecto** todas las transiciones, salvo archivar; cada estado
  concreto redefine solo las suyas y devuelve el estado siguiente.
- `EvaluacionTecnica` delega: `this.estadoActual = this.estadoActual.iniciar()`.
- Si el tiempo se agota o pasa la fecha límite con la prueba en curso, **se entrega lo respondido**;
  `Vencida` es solo para la que nunca se inició (invariante 18).
- `ponerAlDia(rama, ahora)` es el único lugar que decide qué está vencido. Lo llaman el job y la
  apertura de la evaluación.

## F bis.4 Cómo se entera de que la rama se cerró (ADR-0106)

`RamaCerradaListener` escucha `branch.archived` y `hito.created` (con estado terminal) y cancela las
evaluaciones sin terminar. Como los eventos no se guardan, el job de cada minuto cancela lo que un
evento perdido dejó, y cada operación verifica que la rama siga abierta. Se descartó hacerlo en la
transacción de `branches` (las reglas quedarían en dos lugares) y confiar solo en el evento.

## F bis.5 Hitos, avisos y recordatorio

- Asignar, entregar, corregir y vencer agregan un **hito** a la rama que conserva su estado; el texto
  lo leen las dos partes. No disparan el aviso de cambio de estado.
- El **recordatorio** de la fecha límite (RF22) es una fila de `recordatorios` atada a la evaluación.
  El job la reclama 24 horas antes, si la prueba no se inició, con un solo `UPDATE` que la pasa a
  `notificado`: dos pasadas no pueden avisar dos veces.

## F bis.6 Resultado y métricas (RF25)

- Al emitirse el veredicto se suman los puntos por la tecnología de cada pregunta. Una tecnología se
  aprueba con la **misma proporción** que exige la plantilla (60 de 100 → 60 % en cada una).
- Solo una evaluación `Corregida` cambia métricas (invariante 20): una aprobada cuenta como
  entrevista en el ROI, una vez por rama; el heatmap cuenta tests aprobados y desaprobados aparte; y
  en el skill gap **lo medido pesa más** que un rechazo o un Feedback.
- El Postulante ve puntaje, veredicto y resultado por tecnología, **nunca la clave**: ni la opción
  correcta, ni la rúbrica, ni las observaciones (invariante 31).

---

# Parte G — Seguridad, chat, respaldos y lo no construido

## G.1 Autenticación y sesión

- Registro y login con bcrypt (10 rounds). `LoginUseCase` busca en el catálogo `ListaUsuarios`, llama
  a `usuario.autenticar(password, hasher)` y, si falla, `incrementarIntentos()`. No hay bloqueo de
  cuenta.
- JWT con `{sub, role, jti}`. La `Sesion` se **persiste** guardando el **SHA-256 del token**, nunca el
  token. El logout no borra: mueve la expiración a "ahora" (invariante 14).
- `IniciarSesionUseCase` resuelve los permisos **una vez** y guarda el `ContextoSeguridad` en
  `ContextosSesionStore` (un `Map` en memoria). Si el proceso se reinicia, la sesión termina en vez de
  recalcular (invariante 13).
- El Usuario **no guarda rol**: `obtenerRol()` devuelve el `tipo` de su Persona. El Administrador solo
  lo crea el seed.
- OAuth no está construido (`authProvider` queda en `native`).

## G.2 Matriz de permisos

Árbol persistido en `componentes`, raíces por Persona en `persona_componentes`, evaluado con
Composite (Parte H). Hay **una `Accion` por endpoint protegido**; cuántas son y cuál corresponde a
cada endpoint está en [`apps/api/README.md`](../apps/api/README.md). El test
`common/guards/endpoint-permissions.audit.spec.ts` controla que los endpoints declaren la suya.

Endpoints: `GET /security/matrix` (la propia) y la administración: `GET /security/catalog`, `GET`,
`POST`, `PATCH`, `DELETE /security/groups`, `GET /security/personas`, `POST` y `DELETE
/security/personas/:personaId/roots`. El Administrador agrupa acciones pero no las crea.

Otros: `GET /users`, `GET /users/:id`, `GET` y `PATCH /personas/me`, `GET /postulantes`,
`GET /recruiters`.

## G.3 Chat

Un chat por rama entre el Postulante y el Recruiter responsable. `GET` y `POST
/chat/:applicationId/messages`, `GET /chat/:applicationId/attachments/:fileName`.

- Adjuntos: puerto `AttachmentStorage` → `FsAttachmentStorage` (disco); hasta 10 MB, tipos
  `pdf, docx, zip, rar, png, jpg, jpeg, webp`. Solo los leen las dos partes.
- Leer los mensajes marca como leídos los del otro.
- El texto **no** llega por WebSocket: la web consulta cada 5 segundos
  (`use-chat-messages.ts`).
- Está en el código aunque el documento excluye la comunicación directa: decisión registrada en
  ADR-0103.

## G.4 Respaldos

`GET /backup`, `POST /backup`, `GET /backup/:fileName/verify`, `POST /backup/:fileName/restore`,
solo Administrador por defecto; sin pantalla. `DrizzleBackupService` lee todas las tablas en una
transacción `repeatable read` de solo lectura, calcula un checksum SHA-256, restaura en una
transacción y tiene un backup automático a las 03:00 con rotación. Un restore reemplaza tablas
(incluidas las sesiones) y el archivo lleva `passwordHash`: son las dos excepciones de ADR-0103.

## G.5 Lo que NO está construido

| Tema | Estado |
|---|---|
| Ejecutar o corregir código automáticamente | No: lo puntúa una persona contra la rúbrica |
| Recalificar un veredicto, segundo intento, anular o reprogramar una asignación | No |
| Login federado | No |
| Notificaciones push del navegador | No |
| Pantalla de Empresas, exportar reportes, bloqueo de cuenta | No |

---

# Parte H — Patrones de diseño aplicados

## H.0 Mapa

| Patrón | Clase de patrón | Dónde |
|---|---|---|
| Composite (obligatorio) | GoF estructural | `security/domain/` |
| Abstract Factory (obligatorio) | GoF creacional | `security/application/factories/` |
| Template Method | GoF comportamiento | `MatrizPermisosFactoryBase` |
| Strategy | GoF comportamiento | `notificaciones/application/estrategias/` |
| State | GoF comportamiento | `evaluaciones/domain/estado-evaluacion.ts` |
| Observer / eventos de dominio | GoF comportamiento | `domain/events/` + listeners |
| Repository, puertos y adaptadores | Aplicación / arquitectura | `domain/*.repository.ts` + `infrastructure/` |
| Caso de uso | Aplicación | `application/use-cases/` |
| Inyección de dependencias | Arquitectura | tokens `Symbol` en cada módulo |

## H.1 Composite

**Definición:** tratar hojas y composiciones de manera uniforme mediante una interfaz común.

```
ComponentePermiso (abstracta)          security/domain/componente-permiso.ts
  ├─ id, nombre
  ├─ abstract evaluar(codigoAccion): boolean
  ├─ abstract obtenerHijos(): ComponentePermiso[]
  └─ agregar() / remover()  → lanzan error por defecto
        △
  ┌─────┴──────┐
GrupoPermisos        Accion
 hijos                codigoAccion, formularioId
 evaluar = hijos      evaluar = (codigo === codigoAccion)
   .some(evaluar)     obtenerHijos() = []
 (OR recursivo)
```

- **Cliente:** `ContextoSeguridad` (`cargarMatriz`, `tienePermiso`, `listarAcciones`).
  `tienePermiso` delega en la raíz sin conocer la forma ni la profundidad del árbol.
- **Persistido** (`componentes` con padre) y **compartido**: un grupo puede ser raíz de muchas
  Personas, pero tiene un solo padre.
- **Detalle honesto:** `listarAcciones` usa `instanceof Accion` para aplanar; la evaluación sí es
  puramente polimórfica.

**¿Por qué no una lista de permisos?** El Administrador reorganiza grupos en ejecución; con Composite
eso no cambia código.

## H.2 Abstract Factory (y Template Method)

`security/application/factories/matriz-permisos.factory.ts`:

```
MatrizPermisosFactory (interfaz): tipo, raicesPorDefecto(), crear(), sembrar(), otorgarRaices()
        △
MatrizPermisosFactoryBase (abstracta): crear/sembrar/otorgarRaices ya escritos,
        △                              raicesPorDefecto() abstracto
PostulanteMatrizFactory · RecruiterMatrizFactory · AdministradorMatrizFactory

crearFactories(repo) → Record<PersonaTipo, MatrizPermisosFactory>
```

| Rol | Raíces |
|---|---|
| Postulante | Cuenta, Perfiles, Analítica, Pipeline, Seguimiento, Consulta de vacantes, Postulación, Alertas, Notificaciones |
| Recruiter | Cuenta, Pipeline, Seguimiento, Analítica, Publicaciones, Consulta de vacantes, Notificaciones, Contacto |
| Administrador | Cuenta, Administración de permisos, de usuarios, de respaldos y de ramas |

- **Template Method:** la base fija el algoritmo y cada subclase solo completa `raicesPorDefecto()`.
- El registro elige la fábrica según el rol; el árbol que se evalúa en una sesión **se carga de la
  base**. `crear()` arma árboles en memoria solo para tests.
- Pregunta difícil: *¿es Abstract Factory o Factory Method?* El proyecto lo llama Abstract Factory:
  una familia de fábricas intercambiables tras una interfaz, una por rol. La "familia de productos"
  es chica (grupos y acciones del rol); saber defenderlo así.

## H.3 Strategy

Ver F.5. Contexto `ServicioNotificaciones`, estrategia `EstrategiaNotificacion`, concretas
`EstrategiaInApp` y `EstrategiaEmail`. Un parecido menor: `Usuario.autenticar(password, hasher)`
recibe el algoritmo de hash por interfaz (`PasswordHasher`).

**Strategy vs Factory:** Factory decide **qué crear**; Strategy decide **cómo hacer** algo.

## H.4 Observer / eventos de dominio

Publicación y suscripción en proceso con `EventEmitter2`. Regla del repo: se emite **después** de
persistir.

| Evento | Emisor | Quién escucha |
|---|---|---|
| `user.created` | `RegisterUseCase` | `UserCreatedListener` (solo loguea) |
| `persona.created` | `RegisterUseCase` | preferencias por defecto |
| `hito.created` | `AddHitoUseCase`, `AgregarCandidatoUseCase`, `CloneBranchUseCase` | notificaciones; `RamaCerradaListener` (evaluaciones); `HitoCreatedListener` solo loguea |
| `branch.archived` | `ArchiveBranchUseCase` | notificaciones; `RamaCerradaListener`; `BranchArchivedListener` solo loguea |
| `branch.reassigned`, `branch.reactivated` | `ReasignarRamaUseCase`, `ReactivarRamaUseCase` | notificaciones |
| `vacante.publicada` | `CrearVacanteUseCase`, `ActualizarVacanteUseCase` | notificar suscriptores |
| `mensaje.enviado` | `SendMessageUseCase` | notificar destinatario |
| `recordatorio.pendiente` | job diario | notificar |
| `evaluacion.asignada`, `evaluacion.por-vencer`, `evaluacion.vencida`, `evaluacion.por-corregir` | casos de uso de `evaluaciones` | `EvaluacionListener` (notificaciones) |
| `evaluacion.corregida` | `PonerAlDiaUseCase` | `EvaluacionListener`; `EvaluacionCorregidaListener` guarda el resultado por tecnología |

`PostularseUseCase` no emite evento.

**Por qué:** `branches` no conoce a `notificaciones`; se puede agregar una reacción sin tocar el caso
de uso. **Límite:** no hay cola persistente; si el proceso cae entre guardar y notificar, el evento se
pierde. Los jobs cubren los casos ya guardados como pendientes y las vacantes sin notificar.

## H.5 Repository, puertos y adaptadores, DI

```
domain:          BranchRepository (interfaz) + BRANCH_REPOSITORY (Symbol)
infrastructure:  DrizzleBranchRepository implements BranchRepository
module:          { provide: BRANCH_REPOSITORY, useClass: DrizzleBranchRepository }
use case:        @Inject(BRANCH_REPOSITORY) repo: BranchRepository
```

| Puerto | Adaptador |
|---|---|
| `*Repository`, `ListaUsuarios` | `Drizzle*` |
| `EnviadorEmail` | `NodemailerEnviadorEmail` |
| `CanalTiempoReal` | `NotificacionesGateway` |
| `AttachmentStorage` | `FsAttachmentStorage` |

`ListaUsuarios` es el "catálogo" de usuarios del documento: cumple el rol de Repository.

## H.6 Caso de uso

Una clase por acción, con `execute()`; no conoce HTTP ni SQL (salvo las excepciones de A.4). Ejemplos:
`PostularseUseCase`, `ReasignarRamaUseCase`, `EmitirNotificacionUseCase`. Algunos son muy finos
(`PostularseUseCase` delega en el repositorio), y la regla `validarPostulacion` vive en el dominio.

## H.7 Máquinas de estados: con y sin patrón State

| Dónde | Cómo |
|---|---|
| `EvaluacionTecnica` | **patrón State**: una clase por estado (`estado-evaluacion.ts`); la base rechaza y cada estado admite lo suyo |
| `Vacante` | método por transición + `exigirEstado` (lanza error) |
| `Notificacion` | método por transición + `pasar()` (ignora en silencio lo inválido) |
| `Suscripcion` | `pausar` / `activar` |
| Rama | `TERMINAL_STATUSES` y flag `archived`, revalidados en la transacción |

**State** tiene un **contexto** (`EvaluacionTecnica`), un **estado abstracto** (`EstadoEvaluacion`) y
**estados concretos**; el contexto delega y se queda con el estado que le devuelven. En las demás hay
**condicionales con guardas**.

**¿Por qué State ahí y no en `Vacante`?** La evaluación tiene ocho estados y muchas transiciones
prohibidas; la Vacante tiene cinco y cada transición es un cambio de campo: una clase por estado
agregaría código sin agregar reglas.

**State vs Strategy:** la estructura se parece, pero en Strategy el que usa el objeto elige el
algoritmo; en State los propios estados deciden cuál sigue.

## H.8 Otros patrones y técnicas

| Nombre | Dónde | Precisión |
|---|---|---|
| Singleton (vía DI) | proveedores de Nest, `ContextosSesionStore`, instancia de Axios | Lo garantiza el contenedor, no un `getInstance()` |
| Cadena de guards | `@UseGuards(JwtAuthGuard, PermissionsGuard)` | Se parece a Chain of Responsibility; la arma el framework |
| Metadata + guard | `@RequiereAccion` + `PermissionsGuard` | El decorador de TypeScript **no** es el patrón Decorator del GoF |
| DTO + Pipe | `ZodValidationPipe` + esquemas | Valida la frontera |
| Filtros de excepción | `PostulacionErrorFilter`, `PublicacionesErrorFilter`, `aHttp` | Error de dominio a HTTP en el borde |
| Modelo de lectura | `analytics` | CQRS liviano: sin bases separadas |
| Objeto de contexto | `ContextoSeguridad` | Permisos resueltos viajan con la petición |
| Facade (front) | `api.utility.ts`, `services/*` | Interfaz simple sobre Axios |
| Result | `TResult` (`SUCCESS` / `ERROR`) | Errores como valor |
| Invalidación centralizada | `query/branch-dependent-keys.ts` | Una mutación refresca lo derivado |
| Esquema compartido | `packages/models` | Una definición para API y web |
| Patrón en capas / MVC | todo `apps/api` | Separar presentación, lógica y persistencia |

[`patrones-de-diseno.md`](./patrones-de-diseno.md) tiene el catálogo con fragmentos de código.

**Código que existe pero no se usa (no citarlo como ejemplo):** las subclases de `Persona`.

---

# Parte I — Manejo de datos y consistencia

## I.1 Transacciones

| Operación | Qué protege |
|---|---|
| Alta, postulación, candidato, clon | Rama y sus hitos juntos; no quedan empresas ni ramas huérfanas |
| Hito, archivar, reasignar, reactivar | El estado de la rama y la línea de tiempo nunca divergen |
| Feedback | Verificación y alta atómicas |
| Recordatorio | Job y clic no duplican |
| Perfil de Salida | Demover y promover juntos |
| Suscripciones | Límite y duplicados bajo concurrencia |
| Vacante | Empresa y vacante juntas |
| Persona | Persona con sus raíces; nunca sin permisos |
| Grupos de permisos | Sin huérfanos |
| Chat | Conversación y mensaje |
| Asignar una evaluación | Evaluación, hito y recordatorio juntos |
| Iniciar, responder, entregar, corregir | La evaluación, sus respuestas y los hitos, con la rama bloqueada |
| Backup | Foto consistente y restauración completa |

## I.2 Tres técnicas de concurrencia (buena pregunta)

| Técnica | Ejemplo |
|---|---|
| **Bloqueo pesimista** (`FOR UPDATE` / `FOR SHARE`) | vacante al postular, usuario al suscribirse, rama al hacer upsert de recordatorio, versión de CV al cambiar un campo congelado; al cargar feedback, la rama (`FOR SHARE`); toda escritura de una evaluación bloquea primero su rama; toda escritura de una plantilla bloquea su familia |
| **Condición en el UPDATE** (optimista) | hito solo si la rama sigue activa y no terminal; reasignar solo si sigue el mismo responsable; vacante solo si sigue en el estado leído |
| **Restricción única** | feedback por hito, notificación por evento, conversación por rama |

## I.3 Restricciones

- UNIQUE: `usuarios.email`, `personas.usuario_id`, `sesiones.token_jwt`,
  `componentes.codigo_accion`, `modulos.nombre`, `feedback.hito_id`,
  `conversaciones.application_id`, notificaciones `(usuario_id, tipo, clave_evento)`, preferencias
  `(usuario_id, tipo)`.
- UNIQUE de evaluaciones: versión por familia de plantillas y una sola activa por familia; una
  evaluación `Asignada` o `EnCurso` por rama y plantilla; una respuesta por pregunta; una corrección
  por respuesta; un resultado por tecnología; un recordatorio por evaluación.
- CHECK: `componentes_tipo_check`, `vacantes_publicada_check` (responsable y estado van juntos),
  `vacantes_empresa_check`.
- PK compuesta en `persona_componentes`.
- FK en las relaciones principales; hay borrado en cascada en las tablas del chat.

## I.4 Reglas de negocio y dónde se cumplen

| Regla | Mecanismo |
|---|---|
| Una rama activa por Postulante y vacante publicada | `validarPostulacion` con la vacante bloqueada |
| Solo vacante publicada vigente admite ramas | `Vacante.admiteRamas()` |
| Cada parte escribe solo en sus ramas | `usuarioQueGestiona` (dominio; de ahí sale `puedeGestionar`) y `gestionadaPor` (la misma regla como condición SQL) |
| Textos privados entre las partes | `puedeLeer` |
| CV congelado si está en uso | `cv-versions` (`CV_EN_USO`) |
| Máximo 5 suscripciones activas | `Suscripcion` dentro de la transacción |
| Una notificación por evento | UNIQUE |
| Un solo intento cronometrado | estados de la evaluación y la hora del servidor |
| La clave no llega al Postulante | modelos de lectura sin la opción correcta ni la rúbrica |
| Una rama cerrada no tiene evaluaciones sin terminar | listener, verificación en cada operación y job |
| Archivar es borrado lógico | flag `archived`; CV `archivado`; sesiones vencen |

**¿Se borra algo?** Sí, pero poco: suscripciones (con sus coincidencias), vacantes en borrador,
borradores de plantilla, respuestas que el Postulante deja en blanco, grupos y raíces de permisos, adjuntos de chat de un envío fallido, backups viejos y, al restaurar, el
contenido de las tablas. Ramas, hitos y feedback no se borran desde las funciones del producto.

## I.5 Consistencia en el frontend

- TanStack Query: `staleTime` 30 s y `retry: false`. Axios **sí** reintenta hasta 3 veces con espera
  creciente ante errores de red y 408, 429 o 5xx.
- Tras una mutación de rama, `invalidateBranchDependentQueries` refresca `["applications"]`,
  `["cv-versions"]`, `["analytics","overview"]`, `["followup"]`, las de vacantes y las de
  evaluaciones.
- Errores como `TResult`; un 401 borra el token y lleva a `/signin`.

---

# Parte J — El viaje completo de una petición

```
1. Componente → hook → service → api.utility → Axios
     interceptor: Authorization: Bearer <JWT>
2. JwtAuthGuard (shared/auth/jwt-auth.guard.ts)
     verifica firma y expiración → ValidarSesionUseCase: Sesion vigente por SHA-256(token)
     y ContextoSeguridad en memoria → adjunta user, sesionId, contextoSeguridad      (si no, 401)
3. PermissionsGuard (common/guards/permissions.guard.ts)
     lee @RequiereAccion del handler → contextoSeguridad.tienePermiso(codigo)        (si no, 403)
4. Controlador: ZodValidationPipe (400), @CurrentUser()
5. Caso de uso: ¿sobre qué datos? y regla de negocio
6. Repositorio (interfaz) → Drizzle → Postgres
7. Si hubo cambio: evento de dominio → listener → notificación → socket
8. Respuesta → TanStack Query → pantalla
```

**Distinguir siempre:**

| Pregunta | Quién responde |
|---|---|
| Autenticación: ¿quién sos? | JWT + Sesion viva |
| Autorización: ¿qué acción podés hacer? | árbol Composite |
| Pertenencia: ¿sobre qué datos? | cada caso de uso y repositorio (invariante 15) |

Ejemplo: Postulante y Recruiter tienen el permiso `branch.addHito`, pero sobre una rama concreta solo
escribe quien la trabaja. **La matriz decide la acción; el caso de uso decide el dato.**

**En el frontend** la ocultación es solo experiencia de usuario: `config/permissions.config.ts`
(`ROUTE_PERMISSIONS`, `ACTION_PERMISSIONS`, `NAV_ITEMS`), `usePermissions()` (`can`, `canDo`, `canOpen`) y
`RoutePermissionGuard`. Los permisos salen de `GET /auth/me`. El servidor revalida siempre.

---

# Parte K — React/Next.js y el diseño para celular

## K.1 Conceptos

- **Componente:** función que devuelve JSX.
- **Props:** datos que el padre pasa. **Estado (`useState`):** memoria local; al cambiar, se redibuja.
- **Hook:** función `use...` que engancha estado, efectos o datos.
- **`"use client"`:** el componente corre en el navegador.
- **App Router:** cada carpeta con `page.tsx` es una URL; `(auth)` y `(dashboard)` son grupos de rutas
  con su `layout.tsx`. El del dashboard monta `AuthGuard`, `MobileNav`, `Sidebar` y
  `RoutePermissionGuard`.

## K.2 TanStack Query

```ts
export const useApplications = () =>
  useQuery({
    queryKey: ["applications"],
    queryFn: ({ signal }) => applications_service.list(signal),
  });
```

`useQuery` lee y cachea por `queryKey`; `useMutation` escribe y en `onSuccess` invalida.

## K.3 Formularios

`react-hook-form` con `zodResolver` sobre los esquemas de `@repo/models`: la misma regla valida en el
navegador y en la API.

## K.4 Tiempo real y estado

- Un único socket (`useNotificacionesSocket`), montado en `Sidebar`, que sigue montado en el celular
  (solo oculto) para no duplicar conexiones.
- El chat hace polling cada 5 s. No hay Redux ni estado global equivalente.
- El front no decide transiciones: muestra lo que la API permite (`puedeGestionar`, permisos).

## K.5 Diseño para celular

| Elemento | Cómo se resuelve |
|---|---|
| Menú | Bajo `md`: barra superior (`components/mobile-nav.tsx`) con un panel lateral sobre Radix Dialog; desde `md`: columna fija (`sidebar.tsx`). Ambos comparten `sidebar-content.tsx` |
| Alto | `h-dvh`, porque `vh` queda tapado por la barra del navegador del teléfono |
| Diálogos | `ui/dialog.tsx`: ancho con margen, alto máximo `100dvh` menos margen y scroll propio |
| Tablas | Se desplazan dentro de su caja (`overflow-x-auto`), no la página |
| Grillas | Una columna y más desde `sm` o `md` |
| Botones de las tarjetas | Visibles en el celular; con mouse aparecen al pasar por encima |
| Chat | Tarjeta dentro de la página en el celular; ventana flotante desde `md` |

Es **diseño responsive** con las mismas pantallas, no una aplicación móvil aparte.

---

# Parte L — Machete de preguntas del profesor

### Arquitectura

**¿Qué arquitectura tiene?** Monorepo con API NestJS en capas hexagonales por casos de uso, web Next.js
y un paquete de contratos Zod compartido.

**¿Por qué una interfaz de repositorio?** Inversión de dependencias: el negocio depende de un contrato;
Drizzle lo implementa. Permite testear sin base.

**¿Qué es un caso de uso?** Una acción de negocio con `execute()`, sin HTTP ni SQL.

**¿Cómo se comunican los módulos?** Para efectos secundarios, por eventos de dominio en proceso
(Observer). `branches` no conoce a `notificaciones`.

### Patrones

**Composite:** grupo y hoja comparten `evaluar`; el grupo hace OR recursivo; el cliente no conoce la
forma del árbol.

**Abstract Factory:** una fábrica por rol que define, siembra y entrega las raíces de permisos.

**Strategy:** `EstrategiaInApp` y `EstrategiaEmail`, misma interfaz (`aplica`, `entregar`), usadas por
`ServicioNotificaciones`.

**¿Dónde usan State?** En el ciclo de vida de `EvaluacionTecnica`: una clase por estado, la base
rechaza toda transición salvo archivar, y cada estado redefine las que admite. Vacante y Notificación
son máquinas de estados con guardas en la entidad.

**¿Por qué el módulo de evaluaciones escucha eventos en vez de que `branches` lo llame?** Para que el
ciclo de vida viva en un solo lugar y `branches` no conozca las evaluaciones; un job cubre el evento
perdido (ADR-0106).

### Ramas

**¿Quién puede modificar una rama?** Publicada: solo el Recruiter responsable. Externa: el Postulante.

**¿Qué es archivar?** Un flag con motivo; conserva el estado; el Administrador puede reactivar.

**¿Cómo se audita?** Cada hito guarda tipo, emisor, hora del servidor y observaciones; no se edita.

**¿Cómo evitan dos postulaciones a la vez?** Transacción que bloquea la fila de la vacante y revalida.

### Análisis y seguimiento

**¿Cómo se calcula el ROI?** Entrevistas sobre aplicaciones, por versión de CV usada; entrevista =
alcanzó `Entrevista Técnica` o aprobó una evaluación, una sola vez por rama.

**¿Hay un cron para el anti-ghosting?** Sí, diario a las 08:00 de Argentina. Antes era al abrir la
pantalla.

**¿Actor del CU-13?** El Sistema; hoy coincide con el código: lo dispara un job.

### Notificaciones

**¿Cómo se decide a quién avisar?** El listener elige destinatarios según el evento; el caso de uso
filtra por rol y preferencia; la restricción única evita repetidos.

**¿Qué pasa si falla el correo?** Se reintenta; a la tercera queda `Fallido`. La notificación in-app no
cambia.

**¿Qué viaja por el socket?** Solo la cantidad de no leídas.

### Seguridad

**¿Cómo funciona la autenticación?** JWT más Sesion persistida con el hash del token; logout vence la
sesión.

**¿Cuándo rige un cambio de permisos?** Desde el siguiente login.

**¿Qué se cifra?** Archivo del CV, carta, texto libre del Feedback y observaciones de la corrección
de una evaluación, con AES-256-GCM desde la aplicación.

---

## Diferencias conocidas documento y código

| Tema | Documento | Código |
|---|---|---|
| Entidad Recruiter | Clase propia con email | Cuenta de usuario (publicada) o texto en la rama (externa) |
| Recordatorio | pendiente / notificado / resuelto, el de la evaluación para el Recruiter (fig. 16.11) | `notificado` solo lo escribe el aviso de la fecha límite, que recibe el Postulante |
| Estado inicial de la rama | "Postulado" en RF02 | `Enviado`, como en los prototipos |
| Login federado | GitHub y Google | Solo nativo |
| Comunicación directa | Excluida (§3.2) | Hay chat (ADR-0103) |
| Respaldos | No aparecen | Existen (ADR-0103) |
| Evaluaciones | RN-06 descarta el intento si vence la fecha límite en curso | Se entrega lo respondido; el resto, en la [fe de erratas](./DOCUMENTACION.md#71-errata-in-the-academic-deliverable) |
| `FeedbackPostmortem` | Sin puntaje cultural ni veredicto en las clases | Los tiene, como piden RF04 y CU-08 |
| `HitoProceso` | Sin emisor ni observaciones en las clases | Los tiene, como pide RF08 |

## Sin verificar

- Que la aplicación funcione: no se ejecutaron tests, base, servidor ni pantallas (incluido el diseño
  en un teléfono real).
- Numeración de secciones, figuras, RF y CU de los PDF; la regla de "1/3" de robustez.
- El criterio de rendimiento de las métricas (menos de 3 segundos).
