# Guía de Arquitectura de JobBranch — Manual de estudio

> **Outdated (notice added on 2026-12-22).** This study guide describes the code as it was before
> publications, notifications and iteration 1. What it says about which modules are built, the
> Application states, the follow-up and soft delete no longer holds. For the current system see
> [DOCUMENTACION.md](./DOCUMENTACION.md) and [MANUAL-USUARIO.md](./MANUAL-USUARIO.md).

> Documento de estudio para la materia **Ingeniería de Software** (Iteración 1) y **Trabajo de
> Diploma** (Iteración 2), alumno: **Ailén Rodríguez**. Explica cómo funciona el sistema real
> (código del repositorio), dónde vive cada cosa que menciona el documento de iteración, cómo se
> relacionan los objetos, qué patrones de diseño se aplican, cómo se manejan los datos y qué
> significa cada diagrama y cada artefacto del documento.
>
> Fuentes: tu documento `PARCIAL_N2_Aylen_Rodriguez_T_DIPLOMA_v3.pdf`, la guía
> `Guía de Estudio — Arquitectura y Circuito de Alta en JobBranch.pdf`, el resumen de tu compañero
> [`docs/DOCUMENTACION.md`](./DOCUMENTACION.md) (módulo de seguridad) y el código del repo.

---

## Índice

- [Parte A — El sistema en su conjunto](#parte-a--el-sistema-en-su-conjunto)
- [Parte B — Qué sirve cada artefacto de tu documento](#parte-b--qué-sirve-cada-artefacto-de-tu-documento)
- [Parte C — Cómo leer los diagramas: tipos de conexiones](#parte-c--cómo-leer-los-diagramas-tipos-de-conexiones)
- [Parte D — Modelo de dominio: objetos y sus relaciones](#parte-d--modelo-de-dominio-objetos-y-sus-relaciones)
- [Parte E — Iteración 1 en el código (tu Iteración de Ingeniería de Software)](#parte-e--iteración-1-en-el-código)
- [Parte F — Iteración 2 en el código (tu Iteración de Trabajo de Diploma)](#parte-f--iteración-2-en-el-código)
- [Parte G — Las iteraciones de los demás](#parte-g--las-iteraciones-de-los-demás)
- [Parte H — Patrones de diseño aplicados](#parte-h--patrones-de-diseño-aplicados)
- [Parte I — Manejo de datos y consistencia](#parte-i--manejo-de-datos-y-consistencia)
- [Parte J — Seguridad: el viaje completo de una petición](#parte-j--seguridad-el-viaje-completo-de-una-petición)
- [Parte K — React/Next.js explicado para quien no lo sabe](#parte-k--reactnextjs-explicado-para-quien-no-lo-sabe)
- [Parte L — Machete de preguntas del profesor](#parte-l--machete-de-preguntas-del-profesor)

---

# Parte A — El sistema en su conjunto

## A.1 Qué es JobBranch

JobBranch es una plataforma web para **gestionar la búsqueda laboral como si fuera un pipeline de
software**. Cada postulación a un trabajo es una **"Rama"** (`Application` / `RamaAplicacion`), que
avanza por estados (`Enviado → RRHH / Entrevista Técnica → Oferta | Rechazado`), queda registrada en
una **línea de tiempo (hitos)**, y de la que se pueden extraer **métricas** (heatmap, ROI, gaps) y
disparar **alertas anti-ghosting**.

En una frase: *"saber qué versión de CV mandé a cada empresa, en qué estado está cada proceso, qué
tecnologías me hacen avanzar o me hacen rechazar, y cuándo me tienen que dar seguimiento"*.

## A.2 El monorepo (dónde está cada cosa)

```
job-branch-uai/
├── apps/
│   ├── api/          ← Backend NestJS (TypeScript). Puerto 3001. TODA la lógica de negocio.
│   └── web/          ← Frontend Next.js 16 + React 19 (App Router). Puerto 3000. Solo vista.
├── packages/
│   ├── models/       ← @repo/models: esquemas Zod compartidos. EL CONTRATO de dominio.
│   ├── typescript-config/  ← tsconfig compartidos
│   └── vitest-config/      ← presets de testing compartidos
├── docs/             ← documentación (este archivo, DOCUMENTACION.md, RUNBOOK.md)
├── docker-compose.yml← PostgreSQL 17 en contenedor (puerto 5432)
└── turbo.json        ← Turborepo: orquesta build/lint/check entre paquetes
```

**Regla de oro:** el frontend (`apps/web`) **nunca** toca la base de datos ni rutas API propias; solo
habla con `apps/api` por HTTP. `packages/models` define cada entidad **una sola vez** y la usan los
dos lados.

## A.3 Stack tecnológico (qué usa para qué)

| Capa | Tecnología | Para qué sirve |
|---|---|---|
| Lenguaje | TypeScript | Tipado estático en todo el monorepo |
| Monorepo | Turborepo + pnpm | Organizar y compilar apps/paquetes en paralelo con caché |
| Frontend | Next.js 16 (App Router) + React 19 | Rutas por carpeta, server components, UI |
| Estilos | Tailwind CSS + shadcn/ui | Clases utilitarias y componentes (Button, Dialog…) |
| Estado/HTTP (front) | TanStack Query + Axios | Caché de datos, mutaciones, cliente HTTP |
| Formularios | react-hook-form + zodResolver | Formularios con validación Zod |
| Gráficos | recharts | Funnel, heatmap, pie en `/analytics` |
| Backend | NestJS 11 | Módulos, guards, inyección de dependencias, eventos |
| Validación | Zod (`ZodValidationPipe`) | Validar el body/query en el controller |
| ORM | Drizzle ORM | Traduce TypeScript ↔ SQL |
| Base de datos | PostgreSQL 17 (Docker) | Persistencia |
| Auth | JWT + BCrypt (10 rounds) + SHA-256 | Tokens, hash de contraseñas, hash de tokens |
| Testing | Vitest (unit / int / e2e) | `pnpm --filter api test`, `test:db` |

## A.4 Arquitectura en capas

**Backend `apps/api` — arquitectura hexagonal (por casos de uso).** Cada módulo tiene la misma
forma:

```
apps/api/src/modules/<modulo>/
├── presentation/       ← Controladores HTTP (la "puerta"). Nunca contiene SQL.
├── application/        ← Casos de uso (orquestan la regla de negocio) + listeners + factories
├── domain/             ← Entidades, interfaces (repositorios), errores, eventos. Puro, sin infra.
└── infrastructure/     ← Implementaciones concretas (Drizzle/Postgres) que cumplen el contrato
```

Dependencias: `presentation → application → domain ← infrastructure`. El caso de uso depende de una
**interfaz** (p. ej. `BranchRepository`), no de Drizzle; Drizzle la implementa. Eso es **inversión de
dependencias** y permite testear sin base de datos.

**Frontend `apps/web` — capa de datos estricta** (regla en
`apps/web/.agents/rules/nextjs-api-workflow.md`):

```
Componente (features/ o app/)  →  Hook (hooks/use-*.ts)  →  Service (services/*.service.ts)
                                                             →  utilidad api (utilities/api.utility.ts)
                                                             →  Axios (config/axios.config.ts)
```

La UI **nunca importa axios**: solo llama hooks. Ver Parte K.

## A.5 Mapa de módulos → iteraciones (quién hizo qué)

| Módulo backend | Iteración / dueño | Requisitos |
|---|---|---|
| `auth`, `security`, `persona`, `users` | **Iteración A — Core y Seguridad** (equipo) | RF14, RF15, RF16, RF01 |
| `branches` (+ `cv-versions`) | **Iteración B — Pipeline** | RF02, RF03, RF04, RF07, RF08, RF09, RF12 |
| **`analytics`** | **Iteración 1 (tuya) — Análisis y Métricas** | RF10, RF11, RF06 |
| **`followup`** | **Iteración 1 (tuya) — Seguimiento Anti-Ghosting** | RF05, RF12, RF13 |
| Mensajería | Iteración Mensajería — **no implementada aún** | RF17–RF20 |
| Evaluaciones | Iteración D — **no implementada aún** | RF21–RF25 |
| **Publicaciones y Notificaciones** | **Iteración 2 (tuya) — no implementada aún** | RF26–RF30 |

Módulos que existen hoy en `apps/api/src/modules/`: `analytics`, `auth`, `branches`, `cv-versions`,
`followup`, `health`, `persona`, `security`, `users`.

---

# Parte B — Qué sirve cada artefacto de tu documento

Esta es la parte que pediste: **para qué sirve cada cosa que generamos en el documento**.

| Artefacto | Qué es | Para qué sirve | Ejemplo real en tu doc |
|---|---|---|---|
| **RF** (Requerimiento Funcional) | Declaración de **qué** debe hacer el sistema, sin decir cómo. Tiene: descripción, reglas de negocio, flujo básico y flujos alternativos | Es el **contrato** entre cliente y equipo. Todo lo demás se traza a un RF | `RF_Core_10 - Heatmap de Tecnologías` |
| **Ficha técnica de RF** | La tabla con Nombre / Característica / Descripción / Regla de Negocio / Flujo Básico / Flujos Alternativos | Estructurar el RF para que sea verificable y testeable | La tabla de `RF_Core_26` |
| **Regla de negocio (RN/BR)** | Restricción que el código **debe** respetar | Es lo que se valida en los casos de uso y en los tests | "Máximo 5 suscripciones activas" |
| **CU** (Caso de Uso) | Interacción **actor ↔ sistema** con un objetivo concreto. Actores, precondiciones, flujo principal, flujos alternativos, postcondiciones | Describe **quién** hace **qué** y qué responde el sistema; es la base para probar el sistema | `CU-13 - Generar Alertas Anti-Ghosting` (actor: **Sistema**) |
| **Relaciones de CU** | `<<include>>` (siempre ocurre), `<<extend>>` (opcional/condicional), generalización de actores | Reusar flujos y mostrar opcionalidad | CU-26 "incluye" CU-28 (emitir notificación) |
| **Matriz de trazabilidad RF↔CU↔Iteración** | Tabla que liga cada RF con su CU y su iteración | **Control de cambio**: saber qué iteración cubre qué requisito y que nada quede huérfano | Sección 11.9 de tu doc |
| **Guion / prototipo de IU** | Bocetos de las pantallas | Alinear UX antes de programar; los prototipos 1–5 de tu Iteración 2 | "Mis Publicaciones", "Centro de Notificaciones" |
| **Modelo de dominio conceptual** | Clases/objetos del problema y sus relaciones, **antes** de pensar en tablas | Hablar todos el mismo idioma (lenguaje ubicuo) | Diagrama 3.2.1 |
| **Diagrama de robustez (ICONIX)** | Divide cada CU en tres estereotipos: `<<boundary>>` (pantalla/API), `<<control>>` (caso de uso/lógica), `<<entity>>` (dato persistente) | **Puente** entre requisitos y diseño: valida que el flujo del CU tenga por dónde entrar, quién decide y qué guarda. Regla 1/3: ni más ni menos de 1/3 de cada tipo | Robustez de CU-10..CU-13 |
| **Dominio actualizado** | El dominio conceptual + atributos, métodos y multiplicidades derivados del robustez | Evolucionar el modelo con lo aprendido en el diseño preliminar | 4.1.2 |
| **Diagrama de secuencia** | Mensajes en el tiempo entre objetos (lifelines), para **un** flujo concreto | Diseñar la colaboración objeto a objeto antes de codificar | "CU-28 con patrón Strategy" |
| **Diagrama de clases** | Clases con atributos y métodos, relaciones y multiplicidad | El "plano" de la orientación a objetos; de aquí sale el código | 5.2 (PlantUML) |
| **Código** | Implementación real | Evidencia de que el RF está satisfecho | `6.1 Código` → link al repo |
| **Persistencia / Diagrama Entidad-Relación** | Tablas, claves primarias (PK), foráneas (FK) y cardinalidades | Muestra **cómo** se persiste el modelo de dominio en PostgreSQL | `6.2 Persistencia` |
| **Hoja de seguimiento** | Registro fecha / autor / descripción del cambio | Trazabilidad del trabajo del equipo (obligatoria en el parcial) | Sección 13 |

**Relación en cadena (típica pregunta):**

```
RF (qué)  →  CU (quién/cuándo)  →  Robustez (dónde vive cada cosa)  →  Secuencia (cómo colaboran)
                                                                 ↓
                                            Clases (estructura)  →  Código  →  ER (persistencia)
```

---

# Parte C — Cómo leer los diagramas: tipos de conexiones

## C.1 Conexiones del **modelo de dominio / diagrama de clases** (la parte que más se pregunta)

| Conexión | Cómo se dibuja | Significado | Ejemplo en JobBranch |
|---|---|---|---|
| **Asociación** | Línea simple `─────` | Los objetos se conocen entre sí | `Usuario ── Persona` |
| **Asociación dirigida** (navigabilidad) | Línea con punta de flecha `─────▶` | **Solo un lado conoce al otro** y puede "navegar" hacia él | `RamaAplicacion ──▶ VersionPerfil` (la rama apunta al CV; el CV no sabe qué ramas lo usan). Tu devolución decía *"falta asociación dirigida"* y *"el objeto de VersionPerfil debería ir en RamaAplicacion"*: se resuelve con `Application.cvVersionId` (FK en applications). |
| **Agregación** | Diamante **hueco** `◇────` | "tiene un…", relación **débil**: el contenedor puede existir sin el agregado | `RamaAplicacion ◇── Recrutier (contacto)` (el contacto vive embebido pero es desechable) |
| **Composición** | Diamante **macizo** `◆────` | "se compone de…", relación **fuerte**: si muere el todo, mueren las partes | `Application ◆── Hito` (sin rama no existe el hito), `Hito ◆── Feedback` |
| **Herencia / generalización** | Triángulo **hueco** hacia la clase padre `──────▽` | "es un…": subtipos que heredan atributos/métodos | `Postulante ▽ Persona`, `GrupoPermisos ▽ ComponentePermiso`, `Accion ▽ ComponentePermiso` |
| **Dependencia** | Flecha **discontinua** ` - - - ▶` | "usa…": un objeto usa a otro puntualmente (p. ej. como parámetro) | Un caso de uso depende de `RecordatorioRepository` |
| **Realización** | Línea discontinua con triángulo ` - - -▽` | Una clase **implementa** una interfaz | `DrizzleBranchRepository - - -▽ BranchRepository` |
| **Nodo abstracto** | Nombre en *cursiva* o con `{abstract}` | No se instancia | `ComponentePermiso` abstracta |

### Multiplicidad (los números en los extremos)

| Notación | Significa | Ejemplo real |
|---|---|---|
| `1` | exactamente uno | Cada `Application` tiene **1** `Vacante` |
| `0..*` | cero o muchos | Una `Empresa` tiene **0..\*** `Vacante`s |
| `1..*` | al menos uno (obligatorio) | Una `Persona` tiene **1..\*** raíces de permiso (invariante: nunca cero) |
| `0..1` | opcional | `CvVersion.snapshotVacanteId` (FK nullable) |
| `*` / `N` | muchos | `Usuario 1 ── 0..* Sesion` |

**Cómo se lee una asociación con multiplicidad en los dos extremos:**
`Usuario (1) ──── (0..*) Sesion` se lee: *"un Usuario tiene 0 o más Sesiones; una Sesion pertenece
exactamente a un Usuario"*. La multiplicidad se pone en **cada extremo**; la lectura es del punto de
vista del extremo contrario.

**Ejemplo integrado (el que más sale en el parcial):**

```
Usuario (1) ──◆ (1) Persona ─────────▶ (1..*) ComponentePermiso   [por persona_componentes]
   │                                        △
   │ (1)                                     │ hereda
   ├── (0..*) Sesion                    ┌────┴────┐
   │                                    │         │
   ├── (0..*) Application (rama)   GrupoPermisos  Accion
   │        │  (1)                        │ (0..*) contiene
   │        ├──▶ Vacante (1) ──▶ Empresa  └─────────┘
   │        ├──▶ CvVersion
   │        ├── (0..*) Hito ◆── (0..*) Feedback
   │        └── (0..*) Recordatorio
   └── (0..*) CvVersion
```

## C.2 Diagrama de **actividad** (flujo de proceso)

Sirve para mostrar **el paso a paso de un proceso**, no objetos.

| Símbolo | Significado |
|---|---|
| Elipse redondeada | **Inicio / fin** del flujo |
| Rectángulo redondeado | **Acción** ("El sistema valida los datos") |
| Rombo ◇ | **Decisión** (sí/no; de salen 2+ flechas etiquetadas) |
| Barra gruesa █ | **Fork / join** (paralelismo: se bifurca o se sincroniza) |
| Flecha ──▶ | **Transición**: "cuando termina esto, va esto otro" |
| Barra vertical en margen | **Swimlane** (carril): quién es responsable — Actor / Sistema |

Las flechas del diagrama de actividad **son orden temporal**: de un nodo sale lo que sucede
**después**. Si un nodo tiene dos flechas de salida, hay una condición (rombo).

*Ejemplo (tu flujo de publicación de vacante, Iteración 2):*
`Recruiter completa formulario ──▶ ¿datos válidos y fecha futura? ──(sí)──▶ persiste en estado
Publicada ──▶ busca suscriptores coincidentes ──▶ ejecuta CU-28 por cada uno ──▶ muestra confirmación`,
y de la decisión sale `(no)──▶ marca campos con error y vuelve al formulario`.

## C.3 Diagrama de **transición de estados**

Sirve para entidades con **ciclo de vida** (una vacante, una notificación, un recordatorio).

| Elemento | Significado |
|---|---|
| Círculo macizo ● | **Estado inicial** |
| Círculo con doble borro ○ | **Estado final** |
| Elipse/rectángulo redondeado | **Estado** (p. ej. `Borrador`) |
| Flecha etiquetada | **Evento / transición** `estado ──evento [condición]──▶ estado` |
| Rombo en una flecha | **Guardia** (condición entre corchetes) |

*Ejemplo — Publicación de Vacante (tu Iteración 2):*
```
● ──▶ Borrador ──publicar──▶ Publicada ──pausar──▶ Pausada ──reanudar──▶ Publicada
                                │                     │
                                │fecha alcanzada      └──cerrar──▶ Cerrada
                                ▼ (automático)
                             Vencida ──renovar──▶ Publicada
```
Reglas: solo `Borrador` se puede descartar; `Vencida` es automática; la primera publicación notifica
y la renovación no.

*Ejemplo — Anti-Ghosting (tu Iteración 1):* `Activa ──días sin cambios ≥ 7──▶ Warn ──≥ 15──▶
Critical ──recruiter responde──▶ Resuelto`, con el semáforo `ok | warn | critical` del código.

## C.4 Diagrama de **casos de uso**

| Elemento | Significado |
|---|---|
| Elipse | Caso de uso (`CU-10 Generar Heatmap`) |
| Figura de hombre | **Actor** (rol humano: Postulante, Recruiter) |
| Rectángulo | **Frontera del sistema** (qué está dentro) |
| Flecha actor→elipse | Asociación "quién participa" |
| Flecha discontinua `<<include>>` | El flujo **siempre** incluye otro CU |
| Flecha discontinua `<<extend>>` | Extensión **opcional/condicional** |
| Triángulo | Generalización de actor (Recruiter es un tipo de Usuario) |

## C.5 Diagrama de **robustez ICONIX**

Tres estereotipos unidos por flechas, siempre en el orden **Boundary → Control → Entity**:

```
<<boundary>>        <<control>>            <<entity>>
 ┌──────┐         ┌──────────┐          ┌──────────┐
 │Pantalla│───▶  │ Caso de   │────▶   │ Entidad   │
 │o API  │        │ Uso      │          │ persistida│
 └──────┘         └──────────┘          └──────────┘
  (UI, modal,       (orquesta,            (Application,
   controller)       valida)              Recordatorio…)
```

- **Flechas = flujo de mensajes**, en el orden en que ocurren (no son herencias).
- Regla de diseño: **1/3 de cada estereotipo** por diagrama (ni todo UI ni todo entidad).
- En el código se mapea así: `boundary` = `presentation/` + componentes React; `control` =
  `application/use-cases/`; `entity` = `domain/` + tablas.

## C.6 Diagrama de **secuencia**

| Elemento | Significado |
|---|---|
| Rectángulo arriba | **Participante** (objeto/actor) con su lifeline `┆` |
| Rectángulo activado sobre la lifeline | **Barra de activación** (el objeto está ejecutando) |
| Flecha **sólida** | Mensaje **síncrono** (el emisor espera) |
| Flecha **discontinua** | **Retorno** de un mensaje |
| Flecha a sí mismo | Llamada interna |
| `*` en el extremo | Iteración |
| `alt` / `opt` / `loop` | Bloque condicional / opcional / bucle |

Se lee **de arriba hacia abajo = en el tiempo**.

*Ejemplo — alta de rama (tu guía de estudio):*
```
UI: CreateBranchDialog → hook useCreateApplication → service → POST /branches
 ──▶ JwtAuthGuard ──▶ PermissionsGuard(@RequiereAccion) ──▶ Controller(ZodValidationPipe)
 ──▶ CreateBranchUseCase ──▶ BranchRepository(interfaz) ──▶ DrizzleBranchRepository
       ──▶ db.transaction{empresa? vacante? cv? insert applications + hito}
 ◀── Application ──── (retorno) ──── pantalla
```

## C.7 Diagrama **Entidad-Relación** (persistencia)

| Símbolo | Significado |
|---|---|
| Rectángulo | Entidad/tabla |
| PK | **Clave primaria** (identificador único, en este repo: `id uuid`) |
| FK | **Clave foránea** (apunta a la PK de otra tabla → integridad referencial) |
| Línea con |1 / \*| | Cardinalidad (igual que multiplicidad UML) |
| CHECK / UNIQUE | Restricción a nivel de tabla (p. ej. `componentes_tipo_check`) |

Ver el modelo real en la Parte D.

---

# Parte D — Modelo de dominio: objetos y sus relaciones

## D.1 Entidades principales (y dónde vive cada una)

| Objeto en tu doc | Clase / esquema en código | Tabla | Módulo |
|---|---|---|---|
| `Usuario` | `usuario.ts` + `usuarioSchema` | `usuarios` | `users` |
| `Persona` (+ `Postulante`/`Recruiter`/`Administrador`) | `persona.ts` (herencia) + `personaSchema` (unión discriminada Zod) | `personas` | `persona` |
| `RamaAplicacion` / rama | `applicationSchema` (la API la llama **Application/branch**) | `applications` | `branches` |
| `VersionPerfil` / CV | `cvVersionSchema` | `cv_versions` | `cv-versions` |
| `Vacante` | `vacanteSchema` | `vacantes` | (sin módulo propio; usada por `branches`) |
| `Empresa` | `empresaSchema` | `empresas` | (find-or-create en `branches`) |
| `HitoProceso` / hito | `hitoSchema` | `hitos` | `branches` |
| `Feedback` | `feedbackSchema` | `feedback` | `branches` (addFeedback) |
| `Recordatorio` | `recordatorioSchema` | `recordatorios` | `followup` |
| `Sesion` | `sesion.ts` | `sesiones` | `auth` |
| `ComponentePermiso` / `GrupoPermisos` / `Accion` | clases en `security/domain/` | `componentes` | `security` |
| `Modulo` / `Formulario` | `modulo.ts`, `formulario.ts` | `modulos`, `formularios` | `security` |
| Notificación / Suscripción (Iteración 2) | **no existen aún** | — | — |

## D.2 Relaciones con cardinalidad (el modelo real)

```
USUARIO 1 ──◆ 1 PERSONA            (personas.usuario_id UNIQUE; Persona subtipificada por `tipo`)
   │
   ├── 0..* SESION                  (sesiones nunca se borran: expiran por fecha)
   ├── 0..* APPLICATION            (una rama pertenece a un usuario)
   ├── 0..* CV_VERSIONS
   └── (a través de Persona) * ── 1..* COMPONENTE_permiso   [persona_componentes, PK compuesta]

EMPRESA 1 ── 0..* VACANTE 1 ── 0..* APPLICATION
CV_VERSION 1 ── 0..* APPLICATION            (applications.cv_version_id, NOT NULL)
CV_VERSION 0..1 ──▶ VACANTE                 (cv_versions.snapshot_vacante_id, FK nullable)

APPLICATION 1 ── 0..* HITO 1 ── 0..* FEEDBACK
APPLICATION 1 ── 0..* RECORDATORIO          (recordatorios.rama_id FK)

MÓDULO 1 ── 0..* FORMULARIO 1 ── 0..* ACCIÓN
GRUPO_PERMISOS 1 ── 0..* COMPONENTE_PERMISO (autojerarquía: un nodo = a lo sumo 1 padre)
PERSONA * ── 1..* COMPONENTE_PERMISO (raíces; nunca cero)
```

**Notas importantes:**

1. **"Rama" = `Application` = tabla `applications`**, servida por `/branches`. Los `ramaId` de
   `hitos`, `recordatorios` y `/followup/:ramaId/done` son todos `applications.id`.
2. **No hay tabla `recruiters`.** El contacto del reclutador está **denormalizado** en 3 columnas de
   `applications`: `recruiterName`, `recruiterLinkedin`, `recruiterEmail`. *(Tu RF_Core_12 habla de
   entidades `Recruiter` con email único: en el código es una simplificación — saber explicar esa
   diferencia es una pregunta posible.)*
3. **No hay declaraciones `relations()` de Drizzle**: las relaciones son `references()` de columnas y
   los `innerJoin` se hacen a mano en cada repositorio.
4. `Modulo` y `Formulario` **no son nodos del árbol** de permisos: solo agrupan las `Accion`es para
   mostrar la matriz.

## D.3 Máquinas de estados del dominio

| Entidad | Estados | Dónde se valida |
|---|---|---|
| Rama (`applicationStatusSchema`) | `Enviado, RRHH, Entrevista Técnica, Oferta, Rechazado, Archivado` | `hito.schema.ts`; transiciones en `add-hito.use-case.ts` (`assertValidTransition`); terminales en `branches/domain/terminal-statuses.ts` (`Oferta`, `Rechazado`, `Archivado`) |
| CV (`cvVersionEstadoSchema`) | `borrador, disponible, seleccionado_salida, archivado` | `cv-version.schema.ts` + use cases de cv-versions |
| Recordatorio (`recordatorioEstadoSchema`) | `pendiente, notificado, resuelto` (ojo: `notificado` está en el enum pero **el código nunca lo escribe**) | `recordatorio.schema.ts` |
| Vacante (tu Iteración 2) | `Borrador, Publicada, Pausada, Vencida, Cerrada` | **Solo en tu documento** — en el código la tabla `vacantes` **no tiene columna de estado** |

---

# Parte E — Iteración 1 en el código

**Tu Iteración 1 (Ingeniería de Software): Análisis, Métricas y Seguimiento.**
Requisitos: `RF_Core_10` (Heatmap), `RF_Core_11` (ROI), `RF_Core_12` (Registro de Recruiters),
`RF_Core_13` (Anti-Ghosting). Casos de uso: `CU-10` … `CU-13`.

## E.1 Dónde vive cada cosa (tabla maestra de tu iteración)

| Artefacto de tu documento | Dónde está en el código |
|---|---|
| RF_Core_10 / CU-10 — Heatmap | `apps/api/src/modules/analytics/application/use-cases/get-tech-heatmap.use-case.ts` + `application/analytics.folds.ts` (`foldTechHeatmap`) |
| RF_Core_11 / CU-11 — ROI de Perfil | `apps/api/src/modules/analytics/application/use-cases/get-profile-roi.use-case.ts` + `analytics.folds.ts` (`foldProfileRoi`) |
| RF_Core_06 / CU-06 — Dashboard / funnel | `get-conversion.use-case.ts` (`foldConversion`), `get-skill-gaps.use-case.ts`, `get-source-distribution.use-case.ts`, `get-user-stats.use-case.ts` |
| RF_Core_12 / CU-12 — Registro de Recruiters | Columnas `recruiterName/Linkedin/Email` en `apps/api/src/database/schema/applications.schema.ts`; se escriben en `drizzle-branch.repository.ts` (`create`/`clone`); se leen en `drizzle-followup.repository.ts` (`toRecruiter`) |
| RF_Core_13 / CU-13 — Anti-Ghosting | Módulo completo `apps/api/src/modules/followup/` |
| Endpoint único de analítica | `GET /analytics/overview` → `analytics/presentation/analytics.controller.ts` (acción `analytics.overview`) |
| Endpoints de seguimiento | `GET /followup` (`followup.list`) y `POST /followup/:ramaId/done` (`followup.resolve`) → `followup/presentation/followup.controller.ts` |
| Pantalla Analítica | `apps/web/features/analytics/analytics-view.tsx` (ruta `/analytics`) |
| Pantalla Follow-up & Anti-Ghosting | `apps/web/features/followup/followup-view.tsx` (ruta `/followup`) |
| Panel de alertas en el Dashboard | `apps/web/features/dashboard/dashboard-view.tsx` (chip "riesgo ghosting", sección "Alertas Anti-Ghosting") |
| Persistencia de recordatorios | `apps/api/src/database/schema/recordatorios.schema.ts` (tabla `recordatorios`) |
| Schemas compartidos (contratos) | `packages/models/src/schemas/metrics.schema.ts`, `followup.schema.ts`, `recordatorio.schema.ts`, `feedback.schema.ts` |

## E.2 Analítica: cómo funciona por dentro

**Arquitectura del módulo** (es el módulo más "puro" del repo):

```
GET /analytics/overview  (AnalyticsController, con JwtAuthGuard + PermissionsGuard)
        │  ejecuta en paralelo 6 casos de uso:
        ▼
GetConversionUseCase / GetProfileRoiUseCase / GetTechHeatmapUseCase /
GetSkillGapsUseCase / GetSourceDistributionUseCase / GetUserStatsUseCase
        │  cada uno: AnalyticsReadRepository.findApplicationsByUser(userId)
        ▼
DrizzleAnalyticsReadRepository  →  SELECT applications + hitos + cv_versions (solo lectura)
        │
        ▼
analytics.folds.ts   ← ¡la matemática está acá, en funciones PURAS!
        ▼
{ conversion, roi, heatmap, gaps, sources, stats }  →  AnalyticsOverview (Zod, metrics.schema.ts)
```

**Punto clave para el examen:** los casos de uso **no escriben nada**; solo leen filas y delegan el
cálculo en funciones puras (`fold*`), lo que las hace testeadables sin base de datos
(`analytics.folds.spec.ts` + un `*.spec.ts` por caso de uso).

**Las fórmulas (así se calcula cada métrica de tu RF):**

| Métrica | Fórmula real en `analytics.folds.ts` |
|---|---|
| **Heatmap (RF_Core_10)** | Por cada tecnología del `techStack` de la rama se acumula: `applications`, `rejections` (status = `Rechazado`) y `advances` (status ∈ `Entrevista Técnica`, `RRHH`, `Oferta`). `heatmapScore = advances − rejections`. Se ordena por `rejections` desc y se quedan las **TOP 10** (`TOP_N_TECHNOLOGIES = 10`). Las tecnologías salen de la vacante asociada (regla de negocio 2 de tu RF). |
| **ROI (RF_Core_11)** | Agrupa por `cvVersionId`. `roi = entrevistas / aplicaciones`, donde *entrevista* = rama que alcanzó `Entrevista Técnica`. Se incluyen CVs sin aplicaciones (inicializados en `[]`). Ordenado desc. |
| **Funnel de conversión (RF06)** | `FUNNEL_STAGES = [Enviado, RRHH, Entrevista Técnica, Oferta]`; por etapa cuenta cuántas ramas la alcanzaron (unificando el `status` actual con los `status` de sus hitos: `reachedStages`), `conversionRate = count / total`. |
| **Gap de habilidades (RF06)** | De las tecnologías del heatmap: `filter(entry => entry.rejections > entry.advances)` → `{ skill, missingCount: rejections }`. |
| **Stats globales** | `roiGlobal = entrevistas / total`; `gapHabilidades` = lista de skills con más rechazos que avances. |

**"Actualización automática de métricas" (regla de negocio de tu RF):** en este diseño las métricas
**no se persisten precalculadas**: se recalculan **en cada request** de `GET /analytics/overview`
(supuestamente < 3 s, criterio de aceptación). Por eso no hay jobs ni caché. *(Tu listener
`branch-archived.listener.ts` está pensado como "hook para invalidar caché de ROI", pero hoy solo
loguea.)*

## E.3 Anti-Ghosting: cómo funciona por dentro (el más preguntado)

**No hay cron ni scheduler.** Los recordatorios se generan de forma **perezosa (lazy)**: cada vez que
el usuario entra a la pantalla `/followup`, el `GET /followup` dispara primero la generación.

```
GET /followup?threshold=7|10|15        (followup.controller.ts, acción followup.list)
   │
   ▼
ListFollowupsUseCase.execute(usuarioId, thresholds)
   │
   ├─1─▶ GenerateRemindersUseCase.execute(...)     ← ¡genera recordatorios ahora!
   │        por cada rama activa (archived=false y status ∉ {Archivado, Oferta, Rechazado}):
   │          daysSince = calculateDaysSince(lastUpdated)          [followup.utils.ts]
   │          si daysSince < umbral → la salta
   │          si ya hay recordatorio "resuelto" y no aumentaron los días → no re-abre
   │          si no → upsertRecordatorio({ ramaId, fechaVencimiento: hoy,
   │                                       diasInactividad: daysSince, estado: "pendiente" })
   │
   └─2─▶ arma la lista: descarta resueltas, recalcula urgency
         urgency = daysSince ≥ 15 → "critical" | ≥ 7 → "warn" | si no "ok"
         adjunta el recruiter, ordena por daysSince desc,
         devuelve { items, summary: {critical, warn, ok}, thresholds }
```

- **Umbrales:** `DEFAULT_FOLLOWUP_THRESHOLDS = { warn: 7, critical: 15 }` — exactamente los 7 y 15
  días de tu RF_Core_13. Son configurables por query (`resolveThresholds`; `critical` siempre ≥
  `warn`).
- **Resolver un recordatorio:** `POST /followup/:ramaId/done` → `MarkFollowupDoneUseCase` → verifica
  que la rama sea del usuario (**la pertenencia se valida en el caso de uso, no en la matriz de
  permisos**) → `upsertRecordatorio(..., estado: "resuelto")`.
- **De dónde sale `lastUpdated`:** cada vez que se agrega un hito (`addHito`), el repositorio hace
  `UPDATE applications SET status = ..., lastUpdated = ...` **en la misma transacción** que inserta
  el hito. Es decir: *el pipeline actualiza el reloj de inactividad*.
- **El `upsert`** es select-then-insert/update (no usa transacción): si no hay recordatorio lo crea,
  si hay lo actualiza. La unicidad "uno por rama" la garantiza el código, **no** un constraint de la
  tabla.
- **Estados del recordatorio:** el enum tiene `pendiente | notificado | resuelto`, pero solo se
  escriben `pendiente` y `resuelto`. **No hay nada que pase `pendiente → "notificado"`** (eso sería
  el envío real de la alerta; hoy la "alerta" es la propia pantalla de follow-up).

**Diferencias con tu especificación (saberlas te salva de una contradicción):**

| Tu documento | El código |
|---|---|
| "Generación **automática/periódica**" (actor Sistema) | Se genera **al consultar** `GET /followup` (lazy), sin cron |
| Recordatorio con estados `pendiente/notificado/resuelto` | Solo `pendiente` y `resuelto` |
| Tabla/entidad `Recruiter` con email único | 3 columnas denormalizadas en `applications` |
| Feedback con score **1 a 5** | `scoreTecnico`/`scoreCultura` con rango **0 a 10** (`feedback.schema.ts`) |

## E.4 Registro de Recruiters (RF_Core_12) — cómo está modelado

Al **crear o clonar** una rama, el formulario puede traer `recruiter: { name, linkedin?, email? }`
(`recruiterSchema` en `application.schema.ts`), que se guarda en las 3 columnas de `applications`.
`DrizzleFollowupRepository` las reconstruye como objeto (`toRecruiter`) y las muestra en la pantalla
de follow-up junto con plantillas de email. **No existe pantalla ni endpoint CRUD de recruiters**: se
editan junto con la rama.

## E.5 El módulo `branches` (dependencia de tu iteración)

Tu Iteración 1 **lee** datos que produce el módulo Pipeline:

- `create` (transacción): find-or-create `empresas` + `vacantes`, valida que exista la `cv_versions`
  (si no → `CvVersionNotFoundError` → 400), inserta `applications` **e inserta el hito inicial**.
- `clone`: copia todo, `status: "Enviado"`, `archived: false`, hito "Clonado de la rama X".
- `archive`: `status: "Archivado"`, `archived: true` + hito "Rama archivada" (borrado lógico).
- `addHito`: valida transición de estado (no sale de estados terminales ni permite ir directo a
  `Archivado`), inserta hito y actualiza `status`/`lastUpdated` de la rama — **todo en una
  transacción**.
- `addFeedback`: verifica pertenencia con un `innerJoin(hitos → applications)` e inserta en `feedback`.

Eventos que emite (`@nestjs/event-emitter`, en proceso):
`hito.created` (tras persistir) y `branch.archived`. Sus listeners (`branches/application/listeners/`)
hoy **solo loguean**: son los hooks previstos para *"generar el recordatorio anti-ghosting"* y
*"invalidar el caché de ROI"*.

---

# Parte F — Iteración 2 en el código

**Tu Iteración 2 (Trabajo de Diploma): Publicaciones y Notificaciones.**
Requisitos `RF_Core_26`…`RF_Core_30`, casos de uso `CU-26`…`CU-30`.

## F.1 Estado real: **la Iteración 2 todavía NO está implementada**

Verificado con búsquedas en todo el repo: **no existe** ningún módulo, tabla, endpoint, service,
hook ni pantalla de `publicaciones / vacantes-publicadas / suscripciones / notificaciones /
preferencias`.

| Qué | Estado |
|---|---|
| Tabla `vacantes` | **Existe**, pero solo con `id, titulo, descripcion, tecnologiasRequeridas, rangoSalarial, empresaId` — **sin estado, sin fechas, sin creador**. Se usa solo internamente (find-or-create al crear ramas, seed, `snapshotVacanteId`) |
| Schema Zod `vacanteSchema` | Existe en `packages/models`, sin usar en la web |
| Módulo NestJS `vacantes` / `notificaciones` / `suscripciones` | **No existe** |
| Pantallas (Mis Publicaciones, Mis Alertas, Centro de Notificaciones, Preferencias) | **No existen** en `apps/web` |
| Email / WebSockets / Scheduler | **No hay ninguno** en todo el repo (ni `nodemailer`, ni `socket.io`, ni `@nestjs/schedule`) |
| Eventos en proceso (`EventEmitter2`) | Sí: `user.created`, `hito.created`, `branch.archived` — base sobre la que se montaría la emisión de notificaciones |
| Estados `notificado` en `recordatorio` | Pista latente en el enum, sin usar |

**Cómo responder si el profesor pregunta por el código de tu Iteración 2:** *"Está especificada en
el documento (RFs, CU, diagramas, prototipos); la implementación arranca en esta iteración. Las
bases laterales ya están: la tabla `vacantes`, el esquema Zod y el `EventEmitter2` interno, que es
por donde entraría la emisión de notificaciones (evento → preferencias → persistir → entregar)."*

## F.2 Cómo se mapearía la especificación al código (diseño previsto)

Siguiendo la arquitectura del resto del repo, cada CU se implementaría así:

| CU | Módulo | Casos de uso | Repositorio | Tablas nuevas |
|---|---|---|---|---|
| CU-26 Gestionar Publicación de Vacante | `modules/vacantes/` | `CreateVacante`, `TransitionVacante` (máquina de estados Borrador→Publicada→Pausada→Vencida→Cerrada), `ListMisPublicaciones` | `VacanteRepository` (interfaz) → `DrizzleVacanteRepository` | alterar `vacantes`: `estado`, `creadorId` (FK usuario), `fechaPublicacion`, `fechaVencimiento`, `publicadaEn` |
| CU-27 Suscribirse a Alertas | `modules/suscripciones/` | `CreateSuscripcion` (valida: ≥1 tecnología, ≤5 activas, sin duplicados), `Pause/Delete` | `SuscripcionRepository` | `suscripciones` (FK postulante, tecnologias[], modalidad, seniority, estado) |
| CU-28 Emitir Notificación | `modules/notificaciones/` + **Strategy** | `EmitirNotificacionUseCase` con una estrategia de entrega por canal (`InAppEntrega`, `EmailEntrega` — reintento ×3) | `NotificacionRepository` | `notificaciones` (tipo enum 5 valores, titulo, mensaje, estado Pendiente/Entregada/Cancelada/Leída/Archivada, origenTipo+origenId, destinatarioId) + `preferencias_notificacion` |
| CU-29 Bandeja | `modules/notificaciones/presentation/` | `ListNotificaciones`, `MarcarLeida`, `Archivar`, `MarcarTodas` | ídem | — |
| CU-30 Preferencias | `modules/notificaciones/` | `UpdatePreferencias` (bloquea desactivar in-app y `RECORDATORIO_SEGUIMIENTO` para recruiter) | `PreferenciaRepository` | `preferencias_notificacion` |

**El diagrama de secuencia de CU-28 de tu documento ya dice `con Patrón Strategy`**: la idea es que
el *cómo se entrega* (in-app / email) se abstraiga en estrategias intercambiables, mientras el caso
de uso decide *a quién* y *qué*. Eso es exactamente el patrón **Strategy** (Parte H).

**El diagrama de transición de estados de tu Iteración 2** (Vacante y Notificación) se implementaría
igual que el de las ramas: un dominio con `TERMINAL`/transiciones válidas y un caso de uso que
rechace transiciones ilegales (como hace `assertValidTransition` en `add-hito.use-case.ts`).

---

# Parte G — Las iteraciones de los demás

## G.1 Iteración A — Core y Seguridad (RF14, RF15, RF16, RF01)

Es la que documentó tu compañero (`docs/DOCUMENTACION.md`). Resumen ejecutivo:

- **Autenticación** (`modules/auth/`): registro/login con **BCrypt** (10 rounds) y **JWT** firmado
  (`{sub, role, jti}`). La `Sesion` se **persiste** en la tabla `sesiones` guardando el **SHA-256 del
  JWT** (nunca el token). El logout **no borra filas**: mueve la expiración a "ahora".
- **Identidad compuesta:** `Usuario (1)─(1) Persona`; la Persona se subtipifica por `tipo` en
  `postulante | recruiter | administrador`. **El Usuario no guarda rol**: `obtenerRol()` devuelve el
  `tipo` de su Persona. El `Administrador` solo lo crea el seed.
- **Matriz de permisos (RF15, CU-15)**: árbol persistido en `componentes` (grupos y acciones,
  autojerarquía por `padre_id`), con raíces por `Persona` en `persona_componentes`. Evaluado por el
  patrón **Composite** (Parte H).
- **Endpoints de la iteración:** `POST /auth/register`, `POST /auth/login`, `GET /auth/me`,
  `POST /auth/logout`, `GET /security/matrix` + 8 endpoints `/security/*` de administración,
  `GET /users`, `GET /users/:id`.

## G.2 Iteración B — Pipeline (RF02, RF03, RF04, RF07, RF08, RF09, RF12)

Módulo `branches` (+ `cv-versions` para RF01/RF16):

- **Alta de rama** (`POST /branches`): transacción con find-or-create de empresa/vacante, validación
  de CV, insert de `applications` + hito inicial.
- **Estados:** transiciones controladas (`Enviado, RRHH, Entrevista Técnica, Oferta, Rechazado`),
  estados terminales sin salida, `Archivado` solo por el caso de uso `archive`.
- **Timeline inmutable (RF08):** `hitos` solo se **inserta y lee** (nunca UPDATE/DELETE): cada hito
  guarda fecha, estado, nota, días en etapa y quién lo hizo.
- **Clonar (RF07)** y **archivar (RF09, borrado lógico `archived = true`)**.
- **Feedback post-mortem (RF04):** tabla `feedback` colgada de cada hito de entrevista/rechazo
  (scores 0–10, habilidades faltantes).
- **Repositorios de conjunto:** `BranchRepository` (interfaz) / `DrizzleBranchRepository`
  (implementación) — patrón Repository.

## G.3 Iteración Mensajería (RF17–RF20) e Iteración D — Evaluaciones (RF21–RF25)

**Ninguna de las dos está implementada.** No hay módulos `chat`, `mensajes`, `evaluaciones`,
`plantillas`, ni tablas relacionadas. En tu documento aparecen en la matriz de trazabilidad pero
fuera de tu alcance. Si te preguntan: *"son iteraciones de otros miembros del equipo / posteriores;
el código aún no las contiene"*.

---

# Parte H — Patrones de diseño aplicados

## H.1 Composite (RF15) — *patrón obligatorio*

**Definición:** permite tratar **hojas** (objetos individuales) y **composiciones** (grupos) de
manera **uniforme**, a través de una interfaz común.

**En JobBranch:** modela la **matriz de permisos** como un árbol jerárquico.

```
ComponentePermiso (abstracta)          apps/api/src/modules/security/domain/componente-permiso.ts
  ├─ id, nombre
  ├─ abstract evaluar(codigo): boolean
  ├─ abstract obtenerHijos(): ComponentePermiso[]
  └─ agregar()/remover()  →  lanzan error por defecto
        △
  ┌─────┴─────┐
GrupoPermisos            Accion              (domain/grupo-permisos.ts, domain/accion.ts)
 (compuesto)               (hoja)
 - hijos: [...]           - codigoAccion
 - evaluar(c) =           - evaluar(c) = (c === this.codigoAccion)
   hijos.some(evaluar)    - obtenerHijos() = []
   [OR recursivo]         - agregar/remover heredan el throw
```

**Por qué es Composite y no otra cosa:** `GrupoPermisos.evaluar` delega en cada hijo **sin saber si
es otro grupo o una hoja**; el recorrido completo se hace con **un solo método polimórfico** y el
cliente (`ContextoSeguridad.tienePermiso(codigo)`) **nunca conoce la profundidad ni la forma del
árbol**. El árbol además está **persistido** (`componentes` con `padre_id`) y **compartido**: un
mismo grupo puede ser raíz de varias `Persona`s.

**Cliente:** `ContextoSeguridad` (`security/domain/contexto-seguridad.ts`) con `tienePermiso()` y
`listarAcciones()` (aplanado sin repetidos → lo que devuelve `GET /auth/me`).

## H.2 Factory / Abstract Factory (patrón obligatorio, también de seguridad)

**Definición:** encapsula la creación de objetos para que el cliente no decida **qué** instanciar ni
**cómo** construirlo.

**En JobBranch:** una fábrica **por rol** define las raíces por defecto del árbol de permisos.

```
MatrizPermisosFactory (interfaz)        .../security/application/factories/matriz-permisos.factory.ts
  ├─ raicesPorDefecto(): readonly string[]
  ├─ crear(): ComponentePermiso[]
  ├─ sembrar(): Promise<void>            ← inserta los grupos que falten (seed)
  └─ otorgarRaices(personaId)            ← da las raíces a una Persona

PostulanteMatrizFactory  → [Cuenta, Perfiles CV, Analítica, Pipeline, Seguimiento]
RecruiterMatrizFactory   → [Cuenta, Pipeline, Seguimiento, Analítica]
AdministradorMatrizFactory → [Cuenta, Administración de permisos, Administración de usuarios]

crearFactories(repo) → Record<PersonaTipo, MatrizPermisosFactory>   ← selector (Abstract Factory)
```

**Beneficio:** agregar un rol nuevo = una clase nueva + una entrada en el `Record`; ningún cliente
cambia. La fábrica **define, siembra y entrega** raíces; el árbol que se evalúa en cada sesión se
**carga de la base de datos**.

## H.3 Otros patrones presentes

| Patrón | Qué resuelve | Dónde en el código |
|---|---|---|
| **Repository** | Contrato abstracto de persistencia; el negocio no conoce SQL | `BranchRepository` (interfaz en `domain/`) vs `DrizzleBranchRepository` (`infrastructure/`); ídem `FollowupRepository`, `AnalyticsReadRepository`, `ComponentePermisoRepository`… |
| **Use Case / Caso de uso** | Una acción de negocio concreta, orquestada sin acoplarse a HTTP ni a BD | `application/use-cases/*.use-case.ts` (`CreateBranchUseCase`, `GenerateRemindersUseCase`…) |
| **Dependency Injection** | NestJS conecta interfaz → implementación por token | `{ provide: BRANCH_REPOSITORY, useClass: DrizzleBranchRepository }` + `@Inject(BRANCH_REPOSITORY)` |
| **Strategy** (previsto en tu doc) | Intercambiar el algoritmo de entrega (in-app / email) sin tocar el caso de uso | Tu diagrama de secuencia CU-28 "con Patrón Strategy"; en el repo aún no hay implementación |
| **Observer / Domain Events** | Desacoplar "pasó algo" de "quién reacciona" | `EventEmitter2`: `hito.created`, `branch.archived`, `user.created` + listeners `@OnEvent` |
| **Template Method** (implícito) | La base común `MatrizPermisosFactoryBase` define el esqueleto y cada fábrica solo declara `raicesPorDefecto()` | `factories/matriz-permisos.factory.ts` |
| **Singleton** | Instancias únicas compartidas | `ContextosSesionStore` (Map en memoria), instancia única de Axios |
| **MVC / patrón en capas** | Separar Presentación → Lógica → Persistencia | Restricción explícita de tu documento; se cumple en todo `apps/api` |
| **DTO + Validation Pipe** | Validar la frontera de datos | `ZodValidationPipe` + schemas de `@repo/models` |

**Pregunta típica:** *"¿Por qué Composite y no una lista de permisos?"* → Porque los permisos son
**jerárquicos y reestructurables por el Administrador** en tiempo de ejecución (crear/eliminar
grupos, re-colgar ramas); con Composite, reorganizar el árbol **no cambia una línea de código**:
`evaluar` es un OR recursivo agnóstico a la profundidad.

---

# Parte I — Manejo de datos y consistencia

## I.1 Transacciones (atomicidad: todo o nada)

Hay **11 transacciones** en `apps/api`. Las importantes:

| Operación | Qué protege (todo se hace en un solo bloque `db.transaction`) |
|---|---|
| `DrizzleBranchRepository.create` | find-or-create `empresas` + `vacantes` + lookup de `cv_versions` + insert `applications` + insert **hito inicial** → si falla el CV, **rollback total**: no quedan empresas ni ramas huérfanas |
| `clone` | rama clonada + hito "Clonado de…" |
| `archive` | `UPDATE status='Archivado', archived=true` + hito "Rama archivada" → flag y timeline **nunca divergen** |
| `addHito` | check de pertenencia + insert hito + `UPDATE applications SET status, lastUpdated` → **la rama siempre refleja su último hito** |
| `addFeedback` | join de pertenencia + insert en `feedback` |
| `setOutputProfile` (cv) | demueve todas (`esPerfilSalida=false, estado='disponible'`) y promueve la elegida → **invariante: un solo Perfil de Salida** |
| `eliminarGrupo` / `reemplazarHijos` (seguridad) | re-hijos antes de borrar → sin huérfanos ni grupos colgando |
| `CreatePersonaUseCase` | inserta `personas` + raíces en `persona_componentes` → **una Persona nunca existe sin raíces** |
| `seed` | borra en orden inverso de FKs y re-inserta (re-ejecutable sin duplicados) |

**No usan transacción:** `analytics` (solo lectura) y `followup` (upsert select-then-write de un solo
registro).

## I.2 Integridad referencial y restricciones

- **FKs** en casi todas las tablas (`applications` → `usuarios`, `vacantes`, `cv_versions`;
  `hitos` → `applications`; `feedback` → `hitos`; `recordatorios` → `applications`; `sesiones` →
  `usuarios`…). Hoy no se permite borrado en cascada (`no action`), lo que refuerza la prohibición de
  `DELETE`.
- **UNIQUE:** `usuarios.email`, `personas.usuario_id` (garantiza Usuario 1:1 Persona),
  `sesiones.token_jwt`, `componentes.codigo_accion`, `modulos.nombre`.
- **CHECK único del esquema:** `componentes_tipo_check` — un `grupo` no puede tener `codigo_accion`
  ni `formulario_id`; una `accion` debe tener ambos.
- **PK compuesta:** `persona_componentes (persona_id, componente_id)`.
- **Sin `relations()` de Drizzle:** los joins son manuales y explícitos en cada repositorio
  (evita N+1 trayendo la timeline con una segunda query `inArray`).

## I.3 Reglas de negocio que se cumplen en el código (y cómo)

| Regla (tu doc / glosario) | Cómo se garantiza |
|---|---|
| **Prohibición de `DELETE`** (entidades transaccionales) | No hay ningún `DELETE` fuera de la administración de la matriz de permisos. Se archiva con flags/estados |
| **Borrado lógico** | `applications.archived = true` + `status = "Archivado"`; `cv_versions.estado = "archivado"`; `sesiones` expiran por fecha, jamás se borran |
| **Hitos inmutables** | Tabla `hitos` solo con INSERT y SELECT; ningún UPDATE/DELETE en todo el repo |
| **Un solo Perfil de Salida** | Transacción `setOutputProfile` |
| **Límite de 10 MB / PDF-DOCX** | `upload-cv-file.use-case.ts`: `MAX_FILE_SIZE_BYTES = 10MB` y `ALLOWED_MIME_TYPES` (pdf/docx) → `BadRequestException` |
| **Feedback obligatoriamente ligado a un hito** | FK `feedback.hito_id` + check de pertenencia por join |
| **Sin rama sin reclutador responsable (criterio de aceptación)** | *Parcial:* el recruiter es opcional en el formulario (`recruiter?`) — la "integridad referencial del proceso" con recruiter **asignado como entidad** está en tu spec, no en el código actual |
| **Métricas < 3 s** | Se recalculan por request con 2 queries planas + folds en memoria (sin joins pesados) |

## I.4 Consistencia de datos en el frontend

- **TanStack Query** es la fuente de verdad en pantalla: `queryKey` literal por recurso
  (`["applications"]`, `["followup", threshold]`, `["analytics","overview"]`…).
- **Invalidación en cascada:** `query/branch-dependent-keys.ts` define que cualquier mutación de
  rama refresca `["applications"], ["cv-versions"], ["analytics","overview"], ["followup"]` — así
  las métricas y el follow-up **nunca quedan desfasadas** tras crear/clonar/archivar una rama.
- `staleTime: 30_000` y `retry: false`; los errores viajan como `TResult` (`SUCCESS | ERROR`), nunca
  excepciones sin capturar.

---

# Parte J — Seguridad: el viaje completo de una petición

```
1. Frontend: hook → service → api.utility → Axios
   header: Authorization: Bearer <JWT>   (config/axios.config.ts, interceptor)

2. JwtAuthGuard  (apps/api/src/shared/auth/jwt-auth.guard.ts)
   · verifica firma/expiración del JWT (sub, role, jti)
   · ValidarSesionUseCase: busca la Sesion por SHA-256(token) en la tabla sesiones,
     exige que esté vigente y que este proceso tenga su ContextoSeguridad en memoria
   · adjunta a la request: user, sesionId, contextoSeguridad   (si no → 401)

3. PermissionsGuard  (apps/api/src/common/guards/permissions.guard.ts)
   · lee el metadata @RequiereAccion('<codigo>') del handler (decorador SetMetadata)
   · contextoSeguridad.tienePermiso(codigo)  ← recorre el árbol Composite  (si no → 403)
   · NO resuelve permisos él mismo: si no hay contexto, deniega

4. Controller (presentation/)
   · @Body(ZodValidationPipe(schema)) valida con Zod (→ 400 si falla)
   · @CurrentUser() extrae user.sub
   · delega en el Caso de Uso (aquí se valida la PERTENENCIA de los datos)

5. Caso de uso (application/) → interfaz del repositorio (domain/) → implementación Drizzle
6. Respuesta JSON → TanStack Query → pantalla
```

**Dos niveles de seguridad que hay que distinguir** (pregunta clásica):

- **Autenticación** = *¿quién sos?* → JWT + `Sesion` viva (JwtAuthGuard).
- **Autorización** = *¿qué podés hacer?* → árbol Composite (PermissionsGuard) → decide **la acción**.
- **Pertenencia** = *¿sobre qué datos?* → la decide **cada caso de uso**
  (`branch.usuarioId !== userId` → null/404). La matriz nunca decide sobre datos.

**En el frontend** hay un cuarto, **cosmético**: `config/permissions.config.ts`
(`ROUTE_PERMISSIONS`, `ACTION_PERMISSIONS`, `NAV_ITEMS`) + `usePermissions()` filtran menú, rutas
(`RoutePermissionGuard`) y botones (`canDo("createBranch")`). **Es solo UX**: el servidor revalida
siempre. La fuente es `GET /auth/me` → `permisos = contexto.listarAcciones()`.

---

# Parte K — React/Next.js explicado para quien no lo sabe

## K.1 Los conceptos básicos

- **Componente:** una función que devuelve HTML (JSX). Es la pieza de pantalla. Ej.:
  `features/followup/followup-view.tsx`. Es el "cuadrado" del diagrama robustez (`<<boundary>>`).
- **JSX:** HTML dentro de JavaScript: `<button onClick={...}>Hecho</button>`.
- **Props (propiedades):** datos que el componente padre le pasa por parámetro.
- **Estado (`useState`):** memoria local del componente; cuando cambia, React **vuelve a dibujar** la
  pantalla.
- **Hook:** una función de React que "engancha" funcionalidad (estado, efectos, datos del servidor).
  Los nombres de este repo: `use-applications`, `use-followups`, `usePermissions`…
- **`"use client"`:** directiva que dice "este componente corre en el navegador" (necesario si usa
  estado o handlers). Las vistas de `features/` lo tienen.
- **App Router (Next.js):** cada carpeta con `page.tsx` es una URL. `(auth)` y `(dashboard)` son
  **grupos de rutas** (no afectan la URL) que comparten `layout.tsx` (el layout del dashboard monta
  `AuthGuard + Sidebar + RoutePermissionGuard`).
- **Client-side navigation:** `router.replace("/branches")` cambia de pantalla sin recargar.

## K.2 TanStack Query (el "cerebro" de datos)

```ts
// hooks/use-applications.ts — TODO el patrón en 6 líneas
export const useApplications = () =>
  useQuery({
    queryKey: ["applications"],              // identificador de la caché
    queryFn: ({ signal }) => applications_service.list(signal),  // cómo se carga
  });
```

- **`queryKey`:** identificador único de la caché. Misma key = mismos datos compartidos.
- **`useQuery`:** carga datos y devuelve `{ data, isPending, isError }`.
- **`useMutation`:** para acciones (crear/archivar). En `onSuccess` se **invalida** la caché para
  que las pantallas relacionadas se recarguen solas:
  `queryClient.invalidateQueries({ queryKey: ["followup"] })`.
- **Por qué importa para tu iteración:** por esto las métricas (`/analytics`) y el follow-up
  (`/followup`) se refrescan automáticamente cuando cambia una rama.

## K.3 Formularios

```ts
const form = useForm<CreateApplicationInput>({ resolver: zodResolver(createApplicationSchema) });
<form onSubmit={form.handleSubmit(onSubmit)}>
```
`react-hook-form` maneja el estado del formulario y **`zodResolver` valida con el MISMO esquema Zod
que usa el backend** (`@repo/models`) — una sola fuente de verdad de las reglas.

## K.4 Qué NO hay (para no responder de más)

- **No hay WebSockets** ni tiempo real: todo es HTTP + caché de 30 s + invalidación.
- **No hay estado global tipo Redux**: el estado vive en TanStack Query + `useState` local.
- **No hay máquina de estados en el frontend**: las transiciones de estado se validan **en el
  servidor** (`add-hito.use-case.ts`); el frontend solo pinta badges (`status-badge.tsx` +
  `config/status.config.ts`).

---

# Parte L — Machete de preguntas del profesor

### De tu Iteración 1

**¿Qué hace tu iteración?**
*Analiza las postulaciones ya registradas: con el heatmap veo qué tecnologías me hacen avanzar o
rechazar, con el ROI mido qué versión de CV es más efectiva, y con anti-ghosting detecto procesos
sin actividad y genero recordatorios de seguimiento para el reclutador responsable.*

**¿Dónde está el heatmap en el código?**
*`apps/api/src/modules/analytics/` → `get-tech-heatmap.use-case.ts` + el fold `foldTechHeatmap` en
`application/analytics.folds.ts`. Se expone en `GET /analytics/overview` y se pinta en
`apps/web/features/analytics/analytics-view.tsx`.*

**¿Cómo se calcula el ROI?**
*Por cada versión de CV: `entrevistas / aplicaciones`, donde entrevista es una rama que alcanzó
"Entrevista Técnica". Está en `foldProfileRoi`.*

**¿Cómo se dispara el anti-ghosting? ¿Hay un cron?**
*No hay cron. Es **perezoso**: cada `GET /followup` ejecuta primero `GenerateRemindersUseCase`,
que recorre las ramas activas, calcula `días desde lastUpdated` con `calculateDaysSince` y, si supera
el umbral (7 = warn, 15 = critical), hace un upsert del `Recordatorio` en estado `pendiente`.*

**¿Quién es el actor del CU-13?**
*El **Sistema** (no un usuario): es el único caso de uso cuyo actor no es persona.*

**¿De dónde sale `lastUpdated` para medir la inactividad?**
*De `addHito`: al insertar un hito, la transacción actualiza `status` y `lastUpdated` de la rama.
Por eso "que el proceso avance" resetea el reloj de anti-ghosting.*

**¿Dónde están los recruiters?**
*Denormalizados en 3 columnas de `applications` (`recruiterName/Linkedin/Email`), se escriben al
crear/clonar la rama y se leen en el módulo follow-up. Mi especificación pide una entidad `Recruiter`
con email único; el código actual la simplifica así.*

### De arquitectura general

**¿Qué es un caso de uso en el código?**
*Una clase en `application/use-cases/` que orquesta la regla de negocio sin conocer HTTP ni SQL:
recibe parámetros, valida, llama a un repositorio (interfaz) y devuelve un modelo.*

**¿Por qué una interfaz `BranchRepository` y no SQL directo en el caso de uso?**
*Inversión de dependencias (Clean/Hexagonal): el negocio depende de un contrato; Drizzle lo
implementa en `infrastructure/`. Permite testear sin base de datos y cambiar de persistencia.*

**¿Qué garantiza la transacción al crear una rama?**
*Atomicidad: find-or-create de empresa y vacante, validación del CV, insert de la rama e insert del
hito inicial. Si falla el CV se hace rollback completo y no quedan filas huérfanas.*

**¿Se borran datos?**
*No. Borrado lógico: `applications.archived = true` + estado `Archivado`; los hitos son inmutables;
las sesiones expiran pero nunca se borran.*

**¿Cómo funciona la autenticación?**
*JWT firmado + `Sesion` persistida que guarda el SHA-256 del token; en cada petición el
`JwtAuthGuard` verifica el token **y** que la sesión esté vigente; el logout mueve la expiración
("ahora") sin borrar filas.*

**¿Cómo se decide si un usuario puede hacer algo?**
*Dos niveles: el árbol **Composite** de permisos (`@RequiereAccion` + `PermissionsGuard`) decide la
acción; cada **caso de uso** decide si los datos le pertenecen. Un cambio de permisos rige desde el
siguiente login.*

### De patrones

**Composite:** *grupo y hoja comparten la misma interfaz (`evaluar`), un grupo delega recursivamente
en sus hijos, y el cliente nunca conoce la forma del árbol. Lo usamos para la matriz de permisos
jerárquica y reestructurable en runtime.*

**Factory:** *una fábrica por rol (`Postulante/Recruiter/AdministradorMatrizFactory`) define y entrega
las raíces de permisos por defecto; el cliente pide "las raíces del rol X" sin instanciar nada a mano.*

**Repository / Use Case / DI:** *contrato abstracto + implementación Drizzle + orquestación pura +
NestJS conecta ambas por token de inyección.*

**Strategy (tu Iteración 2):** *la entrega de notificaciones tendría estrategias por canal (in-app,
email) intercambiables, y el caso de uso CU-28 decide a quién y qué, no cómo.*

### De tu Iteración 2 (aún sin código)

**¿Está implementada?**
*Está completamente especificada — RF_Core_26 a 30, CU-26 a 30, diagramas de actividad, de estados,
robustez, secuencia, clases, prototipos de IU y persistencia — y es esta iteración la que se
implementa. Las bases laterales ya existen en el repo: la tabla `vacantes`, el esquema Zod y el
`EventEmitter2` interno que dispararía la emisión de notificaciones.*

**¿Cuál es la máquina de estados de la vacante?**
*Borrador → Publicada → (pausar) Pausada → (reanudar) Publicada; Publicada → Vencida automática al
llegar la fecha; Vencida → Publicada (renovar, sin volver a notificar); Publicada/Pausada → Cerrada.
Solo el Borrador se descarta.*

**¿Cómo decide a quién notificar?**
*El evento identifica tipo y origen; para `NUEVA_VACANTE` se consultan las suscripciones activas
coincidentes (≥1 tecnología en común + modalidad/seniority si fueron especificados); luego por
destinatario se consultan sus preferencias (in-app obligatorio, email opcional, sin duplicados).*

---

## Cambios conocidos documento ↔ código (resumen para no contradecirte)

| Tema | Documento | Código |
|---|---|---|
| Generación de recordatorios | automática/periódica (Sistema) | lazy, al consultar `GET /followup` |
| Estados del recordatorio | pendiente / notificado / resuelto | solo pendiente / resuelto |
| Entidad Recruiter | tabla con email único | 3 columnas en `applications` |
| Score de feedback | 1 a 5 | 0 a 10 |
| `isActiva` para archivar | `isActiva = false` | `archived = true` + estado `Archivado` |
| OAuth GitHub/Google (RF14) | federado | solo nativo (BCrypt + JWT); existe el campo `authProvider` |
| WebSockets / email (RF20, RF28) | push + correo diferido | no implementados aún |
| Iteración 2 completa | especificada | no implementada aún |
