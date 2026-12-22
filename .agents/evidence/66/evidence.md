# Evidence — #66

> Captured: 2026-12-22
> Expected evidence: announced in the issue

## UI

Not captured — needs migration 0024_resultados_tecnologia, and starting the API would change the shared permission catalog. The screen is covered by `apps/web/features/evaluaciones/resultado-view.test.tsx`, as the issue announces.

## Backend

### Result by technology of a corrected evaluation (prototype 16.14, with PostgreSQL and GraphQL for SQL and API REST)

- Test: `puntajePorTecnologia > breaks down the 63 of 100 of prototype 16.14, sorted by name, with two gaps` and `VerResultadoUseCase > reads it to the Postulante, without waiting for the stored rows` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/domain/resultado-tecnologia.spec.ts src/modules/evaluaciones/application/use-cases/resultados.use-cases.spec.ts --reporter=verbose` — passed
- Returned by `VerResultadoUseCase` over that fixture (printed by a throwaway spec, not committed; `evaluacion` cut down to its outcome):

  ```
  {"puntajeObtenido":63,"puntajeMaximo":100,"aprobada":true}
  {"tecnologia":"GraphQL","puntajeObtenido":12,"puntajeMaximo":20,"aprobada":true}
  {"tecnologia":"Node.js","puntajeObtenido":14,"puntajeMaximo":25,"aprobada":false}
  {"tecnologia":"PostgreSQL","puntajeObtenido":9,"puntajeMaximo":25,"aprobada":false}
  {"tecnologia":"React","puntajeObtenido":18,"puntajeMaximo":20,"aprobada":true}
  {"tecnologia":"TypeScript","puntajeObtenido":10,"puntajeMaximo":10,"aprobada":true}
  ```

### Consolidation stores each result once, and the job recovers a lost event

- Test: `ConsolidarResultadosUseCase > stores one result per declared technology, and only once` and `EvaluacionesJob > stores the results of a verdict whose event was lost, even when the rest of the run fails` — same command, plus `application/jobs/evaluaciones.job.spec.ts` — passed (3 files, 41 tests)
- Returned (same throwaway spec, two consolidations of one evaluation):

  ```
  stored after two consolidations: 5 rows
  ```

### Adapter and HTTP tiers

`evaluaciones.int.spec.ts`, `evaluaciones.e2e-spec.ts`, `permisos-por-rol.e2e-spec.ts` and `administracion-matriz.e2e-spec.ts` were written or updated but not run (headless limit of the issue).

## Database

```mermaid
erDiagram
  evaluaciones_tecnicas ||--o{ resultados_tecnologia : "has"
  resultados_tecnologia {
    uuid id PK "added"
    uuid evaluacion_id FK "added"
    text tecnologia "added"
    integer puntaje_obtenido "added"
    integer puntaje_maximo "added"
    boolean aprobada "added"
  }
  evaluaciones_tecnicas {
    uuid id PK
  }
```

- Not in the diagram: unique constraint `resultados_evaluacion_tecnologia_unique` on (`evaluacion_id`, `tecnologia`), added
- Totals: Tables 26→27 · columns 201→207 · indexes 9→9 · unique constraints 12→13
