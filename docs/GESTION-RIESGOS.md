# Gestión de Riesgos — JobBranch

> Documento académico (español) de **gestión de riesgos** del proyecto/producto **JobBranch**.
> Cubre: identificación de riesgos potenciales, priorización por efecto y probabilidad, **línea
> base de riesgos a tratar**, estrategias de **prevención, minimización y contingencia** por
> riesgo de la línea base, e **indicadores de monitoreo**. Los riesgos están anclados en el estado
> real del código del repositorio (ver [`ARQUITECTURA.md`](./ARQUITECTURA.md) §9 para la deuda
> arquitectónica asociada).

## Contenido

1. [Objetivo, alcance y metodología](#1-objetivo-alcance-y-metodología)
2. [Identificación de riesgos](#2-identificación-de-riesgos)
3. [Priorización: matriz probabilidad × efecto](#3-priorización-matriz-probabilidad--efecto)
4. [Línea base de riesgos a tratar](#4-línea-base-de-riesgos-a-tratar)
5. [Estrategias por riesgo: prevención, minimización y contingencia](#5-estrategias-por-riesgo-prevención-minimización-y-contingencia)
6. [Indicadores de monitoreo](#6-indicadores-de-monitoreo)
7. [Gobierno de la gestión de riesgos](#7-gobierno-de-la-gestión-de-riesgos)

---

## 1. Objetivo, alcance y metodología

**Objetivo.** Identificar los riesgos que pueden comprometer los objetivos del proyecto (entrega
de las iteraciones, calidad del producto, defensa académica y operación del sistema), priorizarlos
tratando primero los más críticos, definir para cada uno estrategias activas y reactivas, y
establecer los indicadores con los que se vigila su evolución.

**Alcance.** Todo el ciclo de vida del producto: especificación y código (diferencias
documento ↔ código), iteraciones pendientes, operación y despliegue, seguridad, calidad de
pruebas, demostración y sostenibilidad del equipo. Riesgos externos de mercado o legales quedan
fuera de alcance al ser un proyecto académico.

**Metodología.**

1. **Identificación** — fuentes: revisión del código y la documentación del repo
   (`README.md`, `RUNBOOK.md`, `DOCUMENTACION.md`, `GUIA-ARQUITECTURA-JOBBRANCH.md`), las
   especificaciones de iteración (RF/CU), y el análisis de arquitectura (restricciones conocidas).
2. **Evaluación** — escala 1–5 para **probabilidad** (P) y para **efecto/impacto** (E):
   - P: 1 = rara vez, 2 = posible, 3 = probable, 4 = muy probable, 5 = casi segura.
   - E: 1 = menor (incomodidad), 2 = bajo (retraso menor), 3 = medio (fallo funcional o
     retrabajo), 4 = alto (hito/incumplimiento de criterio de aceptación), 5 = crítico (pérdida de
     datos, falla de seguridad o de la demostración).
   - **Prioridad = P × E** (rango 1–25).
3. **Línea base** — se tratan activamente los riesgos con prioridad **≥ 12**; el resto se
   **monitorea** con los indicadores de §6.
4. **Respuesta** — por cada riesgo de la línea base: **prevención** (evita que ocurra),
   **minimización** (reduce probabilidad o efecto si ocurre) y **contingencia** (plan de reacción
   si ocurre igualmente).

---

## 2. Identificación de riesgos

Se identificaron **14 riesgos**, agrupados en categorías.

**Actualización del estado (2026-12-22).** Los puntajes P×E no se recalcularon.

| Estado | Riesgos |
|---|---|
| **Cerrados** (ya no existen) | R-01 (Iteración 2 implementada), R-07 (los recordatorios los genera un job diario), R-14 (el upsert es transaccional y con bloqueo) |
| **Reducidos** | R-02 (quedan las evaluaciones técnicas), R-11 (sin concesiones provisorias), R-12 (los dos botones citados ya funcionan) |
| **Sin cambios** | R-03, R-04, R-05, R-06, R-08, R-09, R-10, R-13 |

| ID | Categoría | Riesgo | Evidencia en el proyecto |
|---|---|---|---|
| R-01 | Alcance / producto | **Cerrado.** Era: la Iteración 2 (Publicaciones y Notificaciones, RF26–RF30) especificada pero no implementada. Hoy está implementada | Módulos `publicaciones` y `notificaciones` en `apps/api/src/modules/`, con sus tablas, endpoints y pantallas; `GUIA-ARQUITECTURA-JOBBRANCH.md` Parte F |
| R-02 | Plazo / entrega | Las **iteraciones restantes del plan** (hoy, las evaluaciones técnicas RF21–RF25) no se completan dentro de los plazos académicos. La mensajería y la Iteración 2 ya están implementadas | Evaluaciones diseñadas, sin módulo, tablas ni pantallas (`GUIA-ARQUITECTURA-JOBBRANCH.md` §G.5) |
| R-03 | Disponibilidad / operación | **Los contextos de permisos de las sesiones viven en memoria** (`ContextosSesionStore`): cualquier reinicio de la API —incluido un reload en `--watch`— **cierra todas las sesiones** obligando a relogin; además impide escalar a más de una instancia | `DOCUMENTACION.md` §5 (ValidarSesionUseCase): una sesión sin contexto en este proceso se cierra; `apps/api/README.md`: "a restart ends every session" |
| R-04 | Seguridad | Explotación de la superficie de autenticación/autorización: `JWT_SECRET` débil o expuesto en `.env`, token almacenado en `localStorage` (riesgo XSS), ausencia de rate-limiting en `POST /auth/login` (fuerza bruta), `intentosFallidos` sin bloqueo | `apps/api/.env` en el repo local, `env.validation.ts` (mínimo 16 caracteres pero sin entropía), interceptor de axios + `auth-token.utility`, no hay `@nestjs/throttler` |
| R-05 | Integridad de datos | **Ejecución accidental de `db:seed`**: vacía los datos de búsqueda laboral de **todos** los usuarios (ramas, hitos, feedback, recordatorios, CVs, vacantes, empresas, chats, suscripciones y notificaciones) antes de reinsertar datos demo | `apps/api/src/database/seed.ts`; `RUNBOOK.md` "The seed is destructive to job-search data" |
| R-06 | Consistencia / calidad de la especificación | **Divergencias documento ↔ código** no reconciliadas (`notificado` nunca se escribe, el Recruiter como cuenta o como texto, OAuth no implementado, chat y respaldos que el documento excluye o no prevé, evaluaciones sin construir) que provoquen contradicciones en la defensa o errores de implementación | `GUIA-ARQUITECTURA-JOBBRANCH.md`, «Diferencias conocidas documento y código» |
| R-07 | Funcionalidad | **Cerrado.** Era: el anti-ghosting no es automático (recordatorios *lazy*). Hoy un job diario a las 08:00 (Argentina) los genera y notifica, y `GET /followup` solo lee | `RecordatoriosJob` → `GenerarRecordatoriosDiariosUseCase` (`followup`), con `@nestjs/schedule` |
| R-08 | Calidad / verificación | **Sin CI**: los tiers de integración y e2e (que requieren `postgres-test`) se corren solo manualmente; un cambio puede romper regresiones que el tier unitario no ve | El repo no tiene pipeline de CI; `pnpm test` solo corre los tiers sin BD |
| R-09 | Demostración | **Fallo del entorno en la defensa/demo**: Docker o el puerto 3000/3001/5432 ocupados, migraciones no aplicadas, o una sesión cerrada por reinicio de la API durante la presentación | Dependencia de Docker + 4 servicios; efecto R-03 en vivo |
| R-10 | Rendimiento | Las **métricas se recalculan en cada request** (`GET /analytics/overview`); con crecimiento del volumen de ramas/hitos puede superar el criterio de aceptación de < 3 s | `analytics.folds.ts` recalcula por request; sin caché ni precálculo |
| R-11 | Autorización | **Deriva de la matriz** si un `Administrador` la edita mal: mayor superficie de autorización de la necesaria. Las concesiones provisorias del `Postulante` ya no existen: Pipeline y Seguimiento son grupos compartidos con el `Recruiter`, y qué rama trabaja cada uno lo decide el caso de uso (invariante 26) | `matriz-permisos.factory.ts`; CU-15 deja la matriz en manos del Administrador |
| R-12 | Experiencia de usuario | **Controles sin handler** (queda el botón de filtros de la pantalla Ramas; «Ver ramas» ya navega y las plantillas de Follow-up ya funcionan) y feedback solo inline (sin toasts): el usuario percibe la demo como "rota" o confusa | `branches-view.tsx`; no hay librería de toasts |
| R-13 | Organizacional | **Conocimiento concentrado**: la especificación, el glosario y las decisiones (ADR) viven mucho en un solo flujo de trabajo; la pérdida de contexto o rotación de quien sostiene el proyecto afecta la continuidad | Un alumno sostiene las iteraciones 1 y 2; docs extensos pero de uso centralizado |
| R-14 | Concorrencia / datos | **Cerrado.** Era: upsert de recordatorios *select-then-insert* sin transacción. Hoy corre en una transacción que bloquea la rama (`FOR UPDATE`). No hay constraint UNIQUE porque una rama puede tener muchos recordatorios (invariante 1) | `DrizzleFollowupRepository.upsertRecordatorio` |

---

## 3. Priorización: matriz probabilidad × efecto

| ID | Riesgo (resumen) | P (1–5) | E (1–5) | Prioridad P×E | Nivel |
|---|---|---|---|---|---|
| R-01 | Iteración 2 sin implementar (**cerrado**) | 5 | 4 | **20** | Crítico |
| R-02 | Iteraciones pendientes fuera de plazo | 4 | 4 | **16** | Crítico |
| R-03 | Reinicio de API cierra todas las sesiones | 4 | 4 | **16** | Crítico |
| R-04 | Superficie de autenticación/autorización | 3 | 5 | **15** | Crítico |
| R-06 | Divergencias documento ↔ código | 4 | 3 | **12** | Alto |
| R-07 | Anti-ghosting no automático (**cerrado**) | 4 | 3 | **12** | Alto |
| R-08 | Sin CI: regresiones en tiers con BD | 4 | 3 | **12** | Alto |
| R-09 | Fallo del entorno en la demo | 3 | 4 | **12** | Alto |
| R-05 | `db:seed` destructivo | 2 | 5 | 10 | Medio |
| R-12 | Controles sin handler / feedback invisible | 5 | 2 | 10 | Medio |
| R-10 | Métricas por request < 3 s con volumen | 3 | 3 | 9 | Medio |
| R-11 | Edición de la matriz | 3 | 3 | 9 | Medio |
| R-13 | Conocimiento concentrado | 3 | 3 | 9 | Medio |
| R-14 | Recordatorios duplicados por concurrencia (**cerrado**) | 2 | 2 | 4 | Bajo |

Los puntajes son los de la evaluación original; los riesgos cerrados se conservan como registro.

Distribución visual de la matriz (celdas con el ID del riesgo):

```
Efecto ▲
   5   │                          R-04
   4   │              R-01        R-03 R-02   R-09
   3   │                        R-06 R-07 R-08   R-10 R-11 R-13
   2   │                                   R-05   R-12
   1   │
       └──────────────────────────────────────────────────▶ Probabilidad
          1        2        3        4        5
```

---

## 4. Línea base de riesgos a tratar

**Línea base = riesgos con prioridad ≥ 12.** Entraron **8 riesgos**; R-01 y R-07 están cerrados, así
que hoy se gestionan activamente **6**, con estrategias (§5) e indicadores (§6), y se revisan en cada
hito del proyecto.

| En línea base | Prioridad | Por qué entra |
|---|---|---|
| **R-01** Iteración 2 sin implementar (**cerrado**) | 20 | Entró por ser el entregable central del Trabajo de Diploma; ya está implementada |
| **R-02** Iteraciones fuera de plazo | 16 | Compromete la entrega completa del plan académico |
| **R-03** Sesiones perdidas al reiniciar la API | 16 | Afecta operación y demostración en vivo, con alta probabilidad en desarrollo |
| **R-04** Superficie de autenticación/autorización | 15 | Efecto crítico (seguridad) aunque la probabilidad sea media: se previene siempre |
| **R-06** Divergencias documento ↔ código | 12 | Contradicciones en la defensa implican pérdida de créditos y retrabajo |
| **R-07** Anti-ghosting no automático (**cerrado**) | 12 | Entró por incumplir un criterio de aceptación explícito; el job diario lo cumple |
| **R-08** Sin CI | 12 | Regresiones silenciosas en los tiers que sí cubren la persistencia |
| **R-09** Fallo del entorno en la demo | 12 | Efecto alto (demo fallida) con probabilidad realista en presentación |

**Riesgos monitorizados (fuera de línea base):** R-05, R-10, R-11, R-12, R-13 (R-14 está cerrado).
Se observan con los indicadores de §6 y **suben a la línea base** si su prioridad alcanza 12 en una
revisión.

---

## 5. Estrategias por riesgo: prevención, minimización y contingencia

### R-01 — Iteración 2 (Publicaciones y Notificaciones) sin implementar · cerrado

El riesgo ya no existe: RF26–RF30 están implementados en los módulos `publicaciones` y
`notificaciones`. No requiere estrategias.

### R-02 — Iteraciones pendientes fuera de plazo · P×E = 16

| Tipo | Estrategia |
|---|---|
| **Prevención** | Planificar las evaluaciones por olas con dependencias claras; estimar por módulo con el patrón ya existente como referencia de velocidad; priorizar RF por valor de defensa |
| **Minimización** | Ejecutar en paralelo lo independiente (módulos sin dependencia entre sí); mantener el `main` siempre compilable (`pnpm check-types`, `pnpm lint`) para no acumular deuda |
| **Contingencia** | Renegociar el alcance por iteración con el referente académico, entregando por partes verificables (criterios de aceptación cumplidos) en vez de una entrega parcial de todo |

### R-03 — Reinicio de la API cierra todas las sesiones · P×E = 16

| Tipo | Estrategia |
|---|---|
| **Prevención** | Documentar la restricción como decisión conocida (ya está en `apps/api/README.md` y `DOCUMENTACION.md` §5); evitar reinicios innecesarios de la API durante sesiones de trabajo/demo (`nest start --watch` recarga con cada cambio) |
| **Minimización** | Comunicar el comportamiento a los usuarios ("toda recarga de la API cierra sesiones"); en demo, levantar la API **compilada** (`pnpm --filter api start`) sin watch para eliminar recargas accidentales |
| **Contingencia** | Si ocurre durante una demo: relogin rápido con la cuenta demo (`demo@jobbranch.dev`) y retomar; si el requisito de escala aparece, rediseñar la resolución de permisos (persistir el árbol por sesión o re-resolverlo en cada petición con caché) como proyecto futuro |

### R-04 — Superficie de autenticación/autorización · P×E = 15

| Tipo | Estrategia |
|---|---|
| **Prevención** | Usar un `JWT_SECRET` de alta entropía (≥ 32 bytes aleatorios), nunca compartir `.env` ni commitearlo (`.env` está en `.gitignore`); mantener la auditoría `endpoint-permissions.audit.spec.ts` en el tier unitario para que ningún endpoint quede sin `Accion`; conservar BCrypt (10 rounds) y el SHA-256 de tokens en `sesiones` |
| **Minimización** | Revisar antes de cada entrega que los endpoints nuevos declaren `@RequiereAccion` y que `PasswordStrength` del registro siga exigiendo 4/4 reglas; acotar el CORS_ORIGIN al origen real de la web |
| **Contingencia** | Ante evidencia de fuerza bruta o token filtrado: rotar `JWT_SECRET` (invalida todos los JWT), cerrar sesiones afectadas (mover expiración) y auditar `sesiones`; ante duda sobre un endpoint, correr el spec de auditoría y la suite e2e `test/sesion.e2e-spec.ts` |

### R-06 — Divergencias documento ↔ código · P×E = 12

| Tipo | Estrategia |
|---|---|
| **Prevención** | Mantener **una sola lista maestra** de diferencias (tabla «Diferencias conocidas documento y código» de `GUIA-ARQUITECTURA-JOBBRANCH.md`) y actualizarla en cada cambio de código o de especificación; ante cada figura contradictoria de la especificación, aplicar la regla ADR-0101 (gobierna el diagrama de clases 19.13, el resto es errata) |
| **Minimización** | Antes de cada entrega o defensa, recorrer la lista con el código a la vista y preparar la respuesta explicativa de cada diferencia (ya preparada en la Parte L de la guía) |
| **Contingencia** | Si se detecta una contradicción nueva en vivo: responder con la regla de erratas y el estado real del código, registrar la errata en la spec y corregir el documento en el plazo inmediato |

### R-07 — Anti-ghosting no automático (generación lazy) · cerrado

El riesgo ya no existe: un job diario (08:00, Argentina) genera los recordatorios de todas las ramas
activas y los notifica, sin que nadie abra la pantalla. El job corre dentro del proceso de la API.
No requiere estrategias.

### R-08 — Sin CI: regresiones en los tiers con BD · P×E = 12

| Tipo | Estrategia |
|---|---|
| **Prevención** | Correr localmente, antes de cada commit de alcance relevante: `pnpm lint`, `pnpm check-types` y `pnpm --filter api test` (tier unitario, apto headless); no commitear sin que pasen |
| **Minimización** | Cuando toque persistencia o endpoints: levantar `db:test:up` + `db:test:migrate` y correr `pnpm --filter api test:db` para cubrir integración y e2e; el spec de auditoría de endpoints cubre sin BD el 100 % de los `Accion` |
| **Contingencia** | Ante una regresión detectada tarde: revertir el commit culpable (git), correr la suite completa de los tres tiers y re-aplicar el cambio con la cobertura que faltaba |

### R-09 — Fallo del entorno en la demo · P×E = 12

| Tipo | Estrategia |
|---|---|
| **Prevención** | **Pre-flight checklist** antes de la demo: `docker compose up -d postgres`, `pnpm --filter api db:migrate`, `pnpm dev` o stack completo `pnpm docker:init`; verificar puertos 3000/3001/5432 libres; entrar una vez con la cuenta demo y recorrer las pantallas clave antes de presentar; API compilada (sin watch) para evitar recargas |
| **Minimización** | Tener preparada la **cuenta demo** (`demo@jobbranch.dev` / `JobBranch#2024`, creada por `db:seed`) con datos de ejemplo (ramas, CVs, recordatorios) para que la demo no dependa de datos en vivo; pantalla de respaldo: capturas de las pantallas clave |
| **Contingencia** | Si el stack local cae: usar `pnpm docker:logs` para diagnosticar, o caer a la captura/screenshots y al recorrido por la documentación; si solo cayó la sesión (R-03), relogin con la cuenta demo y continuar |

### R-05 — `db:seed` destructivo · P×E = 10 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Nunca correr `db:seed` contra una BD con datos que se quieran conservar; leer el aviso del `RUNBOOK.md` antes de ejecutarlo |
| **Minimización** | Si se necesita re-seed, respaldar antes (`pnpm --filter api db:backup`, que usa `pg_dump`) o usar una BD aparte |
| **Contingencia** | Restaurar desde el respaldo (`db:restore`); si no hay, aceptar la pérdida de los datos de búsqueda laboral (las cuentas y la matriz de permisos no se borran) |

### R-10 — Métricas por request < 3 s con volumen · P×E = 9 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Mantener las consultas planas sin N+1 y los folds en memoria (diseño actual); evitar joins pesados al agregar métricas |
| **Minimización** | Medir el tiempo de `GET /analytics/overview` con volumen real; si crece, agregar caché con invalidación (el hook `branch-archived.listener.ts` ya está previsto para esto) |
| **Contingencia** | Precalcular métricas al persistir hitos (tabla derivada) o acotar el horizonte de consulta |

### R-11 — Edición de la matriz · P×E = 9 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Capacitar al `Administrador` sobre las reglas de CU-15 (no se puede quedar una Persona sin raíces, no se crean ciclos, los grupos en uso no se eliminan) |
| **Minimización** | Los casos de uso aplican las reglas de integridad (`UltimaRaizError`, `CicloEnMatrizError`, `GrupoEnUsoComoRaizError`) y la auditoría de endpoints impide permisos "fantasma" |
| **Contingencia** | Ante una matriz editada mal, restaurar el árbol desde `catalogo-matriz.ts` con `db:seed` de la matriz (sincronización idempotente en boot) |

### R-12 — Controles sin handler / feedback invisible · P×E = 10 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Antes de cada demo, recorrer la UI y **ocultar o documentar** los controles decorativos (hoy, el botón de filtros de la pantalla Ramas) para que no se presenten como funcionales |
| **Minimización** | Los estados vacíos, loading y errores inline ya cubren la mayoría de los casos; agregar mensajes donde haga falta |
| **Contingencia** | Si un control no responde en vivo: decir que todavía no está implementado, seguir con la búsqueda y el filtro por estado, y registrar la historia |

### R-13 — Conocimiento concentrado · P×E = 9 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Mantener la documentación viva en el repo (`docs/`, `.agents/`, ADRs) como fuente única, y la guía de estudio como material de transmisión |
| **Minimización** | Revisar la guía y los ADRs en cada hito para que no queden decisiones solo en la conversación |
| **Contingencia** | Ante pérdida de contexto: reconstruir desde `AGENTS.md`, `.agents/specs/` y el glosario de dominio |

### R-14 — Recordatorios duplicados por concurrencia · cerrado

El riesgo ya no existe: el upsert bloquea la rama dentro de una transacción, de modo que el job
diario y un clic toman turnos. No requiere estrategias.

---

## 6. Indicadores de monitoreo

### 6.1 Indicadores de seguimiento de la línea base

| ID | Indicador | Fuente / cómo se mide | Umbral / meta | Frecuencia | Acción al salir de rango |
|---|---|---|---|---|---|
| I-01 | % de RF de la Iteración 2 implementados (RF26–RF30) | Retirado: R-01 cerrado | — | — | — |
| I-02 | Iteraciones del plan entregadas dentro de plazo | Calendario de entregas vs. fechas planificadas | 100 % de las olas previstas | Por hito | Escalar renegociación de alcance (R-02) |
| I-03 | Cierres de sesión por reinicio de la API | Logs de la API (`Sesion has no ContextoSeguridad… ending it`) | 0 durante una sesión de demo/trabajo | Por sesión | Evitar watch en demo; evaluar rediseño (R-03) |
| I-04 | Endpoint sin `Accion` o con código duplicado | `pnpm --filter api test` → `endpoint-permissions.audit.spec.ts` | 0 fallos (cada `Accion` del catálogo servida por exactamente un endpoint) | Cada commit | Corregir el endpoint o el catálogo antes de mergear (R-04) |
| I-05 | Tests verdes (unit + int + e2e) | `pnpm --filter api test` y `pnpm --filter api test:db` | 100 % verde en los tres tiers antes de cada entrega | Por entrega | Revertir el cambio culpable y correr la suite completa (R-08) |
| I-06 | Divergencias documento ↔ código abiertas | Tabla «Diferencias conocidas documento y código» de la guía de arquitectura | 0 nuevas sin registrar entre revisiones | Por entrega/defensa | Registrar errata y actualizar el documento (R-06) |
| I-07 | Criterio "recordatorios automáticos" | Retirado: cumplido con el job diario (R-07 cerrado) | — | — | — |
| I-08 | Latencia de `GET /analytics/overview` (p95) | Medición cronometrada con datos del seed | < 3 s (criterio de aceptación) | Por entrega, con volumen creciente | Optimizar consulta o precálculo (R-10) |
| I-09 | Éxito del pre-flight de demo | Checklist §R-09 completada antes de presentar | Checklist 100 % antes de cada demo | Por demo | Postergar/corrigir el entorno; usar respaldo visual (R-09) |

### 6.2 Indicadores de riesgos monitorizados (señales tempranas)

| ID | Indicador | Umbral de alerta | Frecuencia | Riesgo asociado |
|---|---|---|---|---|
| I-10 | Ejecuciones de `db:seed` sobre la BD de trabajo | Cualquier ejecución sin respaldo previo | Por ejecución | R-05 |
| I-11 | Intentos de login fallidos consecutivos por email | ≥ 5 en minutos (hoy no hay bloqueo) | Semanal (revisión de logs) | R-04 |
| I-12 | Botones/controles de la UI sin handler verificados en recorrido previo | ≥ 1 control decorativo expuesto en demo | Por demo | R-12 |
| I-13 | Raíces del `Postulante` que corresponden a `Recruiter` | Retirado: ya no hay concesiones provisorias | — | R-11 |
| I-14 | Decisión/arquitectura documentada solo en conversación (no en ADR/docs) | ≥ 1 decisión sin ADR o nota | Quincenal | R-13 |
| I-15 | Filas duplicadas en `recordatorios` por `rama_id` | Retirado: R-14 cerrado | — | R-14 |

### 6.3 Tablero de estado de la línea base

Se mantiene un tablero simple (revisión en cada hito) con tres estados por riesgo de la línea
base: **verde** (preventivas aplicadas e indicador en rango), **ámbar** (indicador en tendencia a
salir de rango) y **rojo** (indicador fuera de rango → aplicar contingencia y re-priorizar).

| Riesgo | I-02 | I-03 | I-04 | I-05 | I-06 | I-09 |
|---|---|---|---|---|---|---|
| R-02 | ● | | | | | |
| R-03 | | ● | | | | |
| R-04 | | | ● | | | |
| R-06 | | | | | ● | |
| R-08 | | | | ● | | |
| R-09 | | | | | | ● |

---

## 7. Gobierno de la gestión de riesgos

- **Responsable:** responsable del proyecto (alumno/a a cargo de las iteraciones 1 y 2).
- **Revisión:** en cada hito de entrega y antes de cada demostración; revisión completa
  (re-identificación, re-priorización, re-evaluación de la línea base) al cierre de cada
  iteración.
- **Actualización:** este documento se versiona en el repo (`docs/GESTION-RIESGOS.md`); todo
  cambio de prioridad o de estrategia deja registro con fecha.
- **Escalamiento:** un riesgo que alcance prioridad ≥ 12 en cualquier revisión **entra** a la
  línea base y recibe estrategias en la próxima versión del documento; uno que baje por debajo
  durante dos revisiones consecutivas sale a monitorización.

---

### Referencias

- [`ARQUITECTURA.md`](./ARQUITECTURA.md) — §9 (restricciones y deuda arquitectónica) y §7
  (decisiones con sus contrapartes).
- [`GUIA-ARQUITECTURA-JOBBRANCH.md`](./GUIA-ARQUITECTURA-JOBBRANCH.md) — estado real de las
  iteraciones y diferencias documento ↔ código.
- [`RUNBOOK.md`](./RUNBOOK.md) — operación, seed destructivo y troubleshooting.
- `AGENTS.md` (raíz y `apps/api`) — comandos de verificación y estrategia de testing.
