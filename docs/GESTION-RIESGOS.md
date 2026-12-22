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

Se identificaron **14 riesgos**, agrupados en categorías:

| ID | Categoría | Riesgo | Evidencia en el proyecto |
|---|---|---|---|
| R-01 | Alcance / producto | La **Iteración 2 (Publicaciones y Notificaciones, RF26–RF30)** está especificada pero **no implementada**: no existen módulos, tablas, endpoints ni pantallas de publicaciones, suscripciones, notificaciones ni preferencias | `GUIA-ARQUITECTURA-JOBBRANCH.md` Parte F: ausencia verificada en todo el repo; solo existen la tabla `vacantes` (sin estado), `vacanteSchema` y `EventEmitter2` |
| R-02 | Plazo / entrega | Las **iteraciones restantes del plan** (mensajería RF17–RF20, evaluaciones RF21–RF25 y la implementación de la Iteración 2) no se completan dentro de los plazos académicos | Matriz de trazabilidad: RF17–RF30 sin código; alcance grande por iteración |
| R-03 | Disponibilidad / operación | **Los contextos de permisos de las sesiones viven en memoria** (`ContextosSesionStore`): cualquier reinicio de la API —incluido un reload en `--watch`— **cierra todas las sesiones** obligando a relogin; además impide escalar a más de una instancia | `DOCUMENTACION.md` §5 (ValidarSesionUseCase): una sesión sin contexto en este proceso se cierra; `apps/api/README.md`: "a restart ends every session" |
| R-04 | Seguridad | Explotación de la superficie de autenticación/autorización: `JWT_SECRET` débil o expuesto en `.env`, token almacenado en `localStorage` (riesgo XSS), ausencia de rate-limiting en `POST /auth/login` (fuerza bruta), `intentosFallidos` sin bloqueo | `apps/api/.env` en el repo local, `env.validation.ts` (mínimo 16 caracteres pero sin entropía), interceptor de axios + `auth-token.utility`, no hay `@nestjs/throttler` |
| R-05 | Integridad de datos | **Ejecución accidental de `db:seed`**: vacía `applications`, `hitos`, `cv_versions`, `vacantes`, `empresas`, `feedback` y `recordatorios` de **todos** los usuarios antes de reinsertar datos demo | `RUNBOOK.md` "The seed is destructive to job-search data" |
| R-06 | Consistencia / calidad de la especificación | **Divergencias documento ↔ código** no reconciliadas (recordatorios lazy vs automáticos, estados de recordatorio, recruiter denormalizado, feedback 0–10 vs 1–5, OAuth no implementado) que provoquen contradicciones en la defensa o errores de implementación | `GUIA-ARQUITECTURA-JOBBRANCH.md` tabla «Cambios conocidos documento ↔ código» |
| R-07 | Funcionalidad | El **anti-ghosting no es automático**: la generación de recordatorios es *lazy* (al consultar `GET /followup`), sin cron ni scheduler; si el usuario no visita la pantalla no hay alertas, incumpliendo el criterio "generación automática/periódica" (actor Sistema) | `followup` module: `GenerateRemindersUseCase` invocado desde `ListFollowupsUseCase`; no hay `@nestjs/schedule` en el repo |
| R-08 | Calidad / verificación | **Sin CI**: los tiers de integración y e2e (que requieren `postgres-test`) se corren solo manualmente; un cambio puede romper regresiones que el tier unitario no ve | `AGENTS.md`: "no test runner configured" en CI; solo `pnpm --filter api test` es apto headless |
| R-09 | Demostración | **Fallo del entorno en la defensa/demo**: Docker o el puerto 3000/3001/5432 ocupados, migraciones no aplicadas, o una sesión cerrada por reinicio de la API durante la presentación | Dependencia de Docker + 4 servicios; efecto R-03 en vivo |
| R-10 | Rendimiento | Las **métricas se recalculan en cada request** (`GET /analytics/overview`); con crecimiento del volumen de ramas/hitos puede superar el criterio de aceptación de < 3 s | `analytics.folds.ts` recalcula por request; sin caché ni jobs |
| R-11 | Autorización | **Permisos provisorios del `Postulante`** (raíces de Pipeline y Seguimiento que corresponderían al `Recruiter`) y deriva de la matriz si un `Administrador` la edita mal: mayor superficie de autorización de la necesaria | `PostulanteMatrizFactory` (nota "interim grant" en `apps/api/README.md`); CU-15 deja la matriz en manos del Administrador |
| R-12 | Experiencia de usuario | **Botones sin handler** ("Usar plantilla" en Follow-up, "Ver ramas" en tarjetas de CV) y feedback solo inline (sin toasts): el usuario percibe la demo como "rota" o confusa | `followup-view.tsx`, `profiles-view.tsx`; no hay librería de notificaciones |
| R-13 | Organizacional | **Conocimiento concentrado**: la especificación, el glosario y las decisiones (ADR) viven mucho en un solo flujo de trabajo; la pérdida de contexto o rotación de quien sostiene el proyecto afecta la continuidad | Un alumno sostiene las iteraciones 1 y 2; docs extensos pero de uso centralizado |
| R-14 | Concorrencia / datos | El **upsert de recordatorios es select-then-insert sin transacción ni constraint UNIQUE** ("uno por rama" lo garantiza el código): escrituras concurrentes podrían duplicar recordatorios | `followup.utils.ts` / `DrizzleFollowupRepository.upsertRecordatorio`; sin constraint en `recordatorios.schema.ts` |

---

## 3. Priorización: matriz probabilidad × efecto

| ID | Riesgo (resumen) | P (1–5) | E (1–5) | Prioridad P×E | Nivel |
|---|---|---|---|---|---|
| R-01 | Iteración 2 sin implementar | 5 | 4 | **20** | Crítico |
| R-02 | Iteraciones pendientes fuera de plazo | 4 | 4 | **16** | Crítico |
| R-03 | Reinicio de API cierra todas las sesiones | 4 | 4 | **16** | Crítico |
| R-04 | Superficie de autenticación/autorización | 3 | 5 | **15** | Crítico |
| R-06 | Divergencias documento ↔ código | 4 | 3 | **12** | Alto |
| R-07 | Anti-ghosting no automático (lazy) | 4 | 3 | **12** | Alto |
| R-08 | Sin CI: regresiones en tiers con BD | 4 | 3 | **12** | Alto |
| R-09 | Fallo del entorno en la demo | 3 | 4 | **12** | Alto |
| R-05 | `db:seed` destructivo | 2 | 5 | 10 | Medio |
| R-12 | Botones sin handler / feedback invisible | 5 | 2 | 10 | Medio |
| R-10 | Métricas por request < 3 s con volumen | 3 | 3 | 9 | Medio |
| R-11 | Permisos provisorios / edición de matriz | 3 | 3 | 9 | Medio |
| R-13 | Conocimiento concentrado | 3 | 3 | 9 | Medio |
| R-14 | Recordatorios duplicados por concurrencia | 2 | 2 | 4 | Bajo |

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

**Línea base = riesgos con prioridad ≥ 12.** Son **8 riesgos** que se gestionan activamente con
estrategias (§5) e indicadores (§6); se revisan en cada hito del proyecto.

| En línea base | Prioridad | Por qué entra |
|---|---|---|
| **R-01** Iteración 2 sin implementar | 20 | Es el entregable central del Trabajo de Diploma: sin él, el objetivo del proyecto no se cumple |
| **R-02** Iteraciones fuera de plazo | 16 | Compromete la entrega completa del plan académico |
| **R-03** Sesiones perdidas al reiniciar la API | 16 | Afecta operación y demostración en vivo, con alta probabilidad en desarrollo |
| **R-04** Superficie de autenticación/autorización | 15 | Efecto crítico (seguridad) aunque la probabilidad sea media: se previene siempre |
| **R-06** Divergencias documento ↔ código | 12 | Contradicciones en la defensa implican pérdida de créditos y retrabajo |
| **R-07** Anti-ghosting no automático | 12 | Incumple un criterio de aceptación explícito de la especificación |
| **R-08** Sin CI | 12 | Regresiones silenciosas en los tiers que sí cubren la persistencia |
| **R-09** Fallo del entorno en la demo | 12 | Efecto alto (demo fallida) con probabilidad realista en presentación |

**Riesgos monitorizados (fuera de línea base):** R-05, R-10, R-11, R-12, R-13, R-14. Se observan
con los indicadores de §6 y **suben a la línea base** si su prioridad alcanza 12 en una revisión.

---

## 5. Estrategias por riesgo: prevención, minimización y contingencia

### R-01 — Iteración 2 (Publicaciones y Notificaciones) sin implementar · P×E = 20

| Tipo | Estrategia |
|---|---|
| **Prevención** | Descomponer RF26–RF30 en sub-entregas pequeñas (módulo `vacantes` con máquina de estados → `suscripciones` → `notificaciones` con Strategy → bandeja → preferencias) siguiendo la forma de módulo ya probada del repo; mantener la trazabilidad RF↔CU↔código actualizada en cada entrega |
| **Minimización** | Construir primero el **camino vertical mínimo** (publicar vacante + suscribirse + notificación in-app) para tener algo demostrable temprano; reutilizar las bases laterales existentes (tabla `vacantes`, `vacanteSchema`, `EventEmitter2`) en lugar de infraestructura nueva |
| **Contingencia** | Si el plazo no alcanza: acotar el alcance demostrable a la parte implementada, dejando RF26–RF30 especificadas con el diseño previsto (diagramas, prototipos) y explicitly declarado el estado "especificado, no implementado" — como hoy se hace con mensajería/evaluaciones |

### R-02 — Iteraciones pendientes fuera de plazo · P×E = 16

| Tipo | Estrategia |
|---|---|
| **Prevención** | Planificar por olas con dependencias claras (la Iteración 2 no depende de mensajería/evaluaciones); estimar por módulo con el patrón ya existente como referencia de velocidad; priorizar RF por valor de defensa |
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
| **Prevención** | Mantener **una sola lista maestra** de diferencias (tabla «Cambios conocidos» de `GUIA-ARQUITECTURA-JOBBRANCH.md`) y actualizarla en cada cambio de código o de especificación; ante cada figura contradictoria de la especificación, aplicar la regla ADR-0023 (gobierna el diagrama de clases 19.13, el resto es errata) |
| **Minimización** | Antes de cada entrega o defensa, recorrer la lista con el código a la vista y preparar la respuesta explicativa de cada diferencia (ya preparada en la Parte L de la guía) |
| **Contingencia** | Si se detecta una contradicción nueva en vivo: responder con la regla de erratas y el estado real del código, registrar la errata en la spec y corregir el documento en el plazo inmediato |

### R-07 — Anti-ghosting no automático (generación lazy) · P×E = 12

| Tipo | Estrategia |
|---|---|
| **Prevención** | Dejar explícito en la documentación que la generación es **perezosa y bajo demanda** (por diseño actual) y por qué (sin scheduler); no prometer comportamiento de cron |
| **Minimización** | La pantalla `/followup` dispara la generación en **todas** las visitas y el Dashboard ya muestra alertas de ghosting (≥ 7 días), lo que maximiza la cobertura práctica; documentar los umbrales 7/10/15 |
| **Contingencia** | Si el criterio "automático" es exigido: implementar `@nestjs/schedule` con un job diario que llame a `GenerateRemindersUseCase` (cambio acotado: un módulo + un listener, sin tocar el dominio), o disparar la generación desde el evento `hito.created`/al inicio de sesión |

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
| **Minimización** | Si se necesita re-seed, respaldar antes (`pg_dump`) o usar una BD aparte |
| **Contingencia** | Restaurar desde el respaldo; si no hay, aceptar la pérdida (los datos afectados son de demostración: ramas, hitos, CVs — no usuarios ni permisos, que el seed no toca) |

### R-10 — Métricas por request < 3 s con volumen · P×E = 9 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Mantener las consultas planas sin N+1 y los folds en memoria (diseño actual); evitar joins pesados al agregar métricas |
| **Minimización** | Medir el tiempo de `GET /analytics/overview` con volumen real; si crece, agregar caché con invalidación (el hook `branch-archived.listener.ts` ya está previsto para esto) |
| **Contingencia** | Precalcular métricas al persistir hitos (tabla derivada) o acotar el horizonte de consulta |

### R-11 — Permisos provisorios / edición de la matriz · P×E = 9 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Mantener la nota "interim grant" visible en la documentación; capacitar al `Administrador` sobre las reglas de CU-15 (no se puede quedar una Persona sin raíces, no se crean ciclos, los grupos en uso no se eliminan) |
| **Minimización** | Los casos de uso aplican las reglas de integridad (`UltimaRaizError`, `CicloEnMatrizError`, `GrupoEnUsoComoRaizError`) y la auditoría de endpoints impide permisos "fantasma" |
| **Contingencia** | Para retirar las raíces provisorias del `Postulante`: quitarlas de `PostulanteMatrizFactory` y de las Personas afectadas al cerrar la separación del lado Recruiter; ante una matriz editada mal, restaurar el árbol desde `catalogo-matriz.ts` con `db:seed` de la matriz (sincronización idempotente en boot) |

### R-12 — Botones sin handler / feedback invisible · P×E = 10 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Antes de cada demo, recorrer la UI y **ocultar o documentar** los controles decorativos ("Usar plantilla", "Ver ramas") para que no se presenten como funcionales |
| **Minimización** | Los estados vacíos, loading y errores inline ya cubren la mayoría de los casos; agregar mensajes donde haga falta |
| **Contingencia** | Si un botón falla en vivo: explicar que es un panel de plantillas de referencia (el texto es copiable) y registrar la historia para implementarlo |

### R-13 — Conocimiento concentrado · P×E = 9 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Mantener la documentación viva en el repo (`docs/`, `.agents/`, ADRs) como fuente única, y la guía de estudio como material de transmisión |
| **Minimización** | Revisar la guía y los ADRs en cada hito para que no queden decisiones solo en la conversación |
| **Contingencia** | Ante pérdida de contexto: reconstruir desde `AGENTS.md`, `.agents/specs/` y el glosario de dominio |

### R-14 — Recordatorios duplicados por concurrencia · P×E = 4 (monitorizado)

| Tipo | Estrategia |
|---|---|
| **Prevención** | Evitar llamadas concurrentes a `GET /followup` (hoy es un solo usuario por sesión típica); si se replica la API, revisar esto primero |
| **Minimización** | Detectar duplicados con una consulta de control (`GROUP BY rama_id HAVING count(*) > 1`) |
| **Contingencia** | Agregar un `UNIQUE` parcial en `recordatorios(rama_id)` donde `estado <> 'resuelto'` + migración, y depurar duplicados |

---

## 6. Indicadores de monitoreo

### 6.1 Indicadores de seguimiento de la línea base

| ID | Indicador | Fuente / cómo se mide | Umbral / meta | Frecuencia | Acción al salir de rango |
|---|---|---|---|---|---|
| I-01 | % de RF de la Iteración 2 implementados y verificados (RF26–RF30) | Matriz de trazabilidad; conteo de módulos/`Accion`/pantallas existentes | ≥ 80 % al cierre del plazo | Semanal | Re-planificar olas o renegociar alcance (R-01, R-02) |
| I-02 | Iteraciones del plan entregadas dentro de plazo | Calendario de entregas vs. fechas planificadas | 100 % de las olas previstas | Por hito | Escalar renegociación de alcance (R-02) |
| I-03 | Cierres de sesión por reinicio de la API | Logs de la API (`Sesion has no ContextoSeguridad… ending it`) | 0 durante una sesión de demo/trabajo | Por sesión | Evitar watch en demo; evaluar rediseño (R-03) |
| I-04 | Endpoint sin `Accion` o con código duplicado | `pnpm --filter api test` → `endpoint-permissions.audit.spec.ts` | 0 fallos (29/29 códigos) | Cada commit | Corregir el endpoint o el catálogo antes de mergear (R-04) |
| I-05 | Tests verdes (unit + int + e2e) | `pnpm --filter api test` y `pnpm --filter api test:db` | 100 % verde en los tres tiers antes de cada entrega | Por entrega | Revertir el cambio culpable y correr la suite completa (R-08) |
| I-06 | Divergencias documento ↔ código abiertas | Tabla «Cambios conocidos» de la guía de arquitectura | 0 nuevas sin registrar entre revisiones | Por entrega/defensa | Registrar errata y actualizar el documento (R-06) |
| I-07 | Criterio "recordatorios automáticos" | Presencia de scheduler o disparador equivalente en el repo | Cumplido o diferido con decisión explícita | Por entrega | Implementar job diario o declarar la diferación (R-07) |
| I-08 | Latencia de `GET /analytics/overview` (p95) | Medición cronometrada con datos del seed | < 3 s (criterio de aceptación) | Por entrega, con volumen creciente | Optimizar consulta o precálculo (R-10) |
| I-09 | Éxito del pre-flight de demo | Checklist §R-09 completada antes de presentar | Checklist 100 % antes de cada demo | Por demo | Postergar/corrigir el entorno; usar respaldo visual (R-09) |

### 6.2 Indicadores de riesgos monitorizados (señales tempranas)

| ID | Indicador | Umbral de alerta | Frecuencia | Riesgo asociado |
|---|---|---|---|---|
| I-10 | Ejecuciones de `db:seed` sobre la BD de trabajo | Cualquier ejecución sin respaldo previo | Por ejecución | R-05 |
| I-11 | Intentos de login fallidos consecutivos por email | ≥ 5 en minutos (hoy no hay bloqueo) | Semanal (revisión de logs) | R-04 |
| I-12 | Botones/controles de la UI sin handler verificados en recorrido previo | ≥ 1 control decorativo expuesto en demo | Por demo | R-12 |
| I-13 | Raíces del `Postulante` que corresponden a `Recruiter` | Presencia de las concesiones provisorias tras la separación del pipeline | Por entrega | R-11 |
| I-14 | Decisión/arquitectura documentada solo en conversación (no en ADR/docs) | ≥ 1 decisión sin ADR o nota | Quincenal | R-13 |
| I-15 | Filas duplicadas en `recordatorios` por `rama_id` | ≥ 1 duplicado | Mensual (query de control) | R-14 |

### 6.3 Tablero de estado de la línea base

Se mantiene un tablero simple (revisión en cada hito) con tres estados por riesgo de la línea
base: **verde** (preventivas aplicadas e indicador en rango), **ámbar** (indicador en tendencia a
salir de rango) y **rojo** (indicador fuera de rango → aplicar contingencia y re-priorizar).

| Riesgo | I-01 | I-03 | I-04 | I-05 | I-06 | I-07 | I-09 |
|---|---|---|---|---|---|---|---|
| R-01 / R-02 | ● | | | | | | |
| R-03 | | ● | | | | | |
| R-04 | | | ● | | | | |
| R-06 | | | | | ● | | |
| R-07 | | | | | | ● | |
| R-08 | | | | ● | | | |
| R-09 | | | | | | | ● |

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
