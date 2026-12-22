# Evidence — #65

> Captured: 2026-12-22
> Expected evidence: announced in the issue's Acceptance Criteria

## UI

Not captured — needs migration `0023_correcciones_manuales`, and starting the API would change the shared permission
catalog. `apps/web/features/evaluaciones/correccion-view.test.tsx` covers the screen (8 tests passed).

## Backend

### Scoring, the verdict and each refusal

- Test: `correccion.use-cases.spec.ts` (15 tests) — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/application/use-cases/correccion.use-cases.spec.ts --reporter=verbose` — passed
- Returned (in order, by the use cases over the in-memory repository, printed by a throwaway spec; fields trimmed):

  ```
  GET before scoring    -> PendienteRevision, puntajeObtenido null, automatico 40/40, puntajeParcial 40, correccion null
  verdict while pending -> CORRECCION_INCOMPLETA: Falta corregir 1 ítem de código
  score 61              -> PUNTAJE_FUERA_DE_RANGO: El puntaje tiene que estar entre 0 y 60
  score 30              -> PendienteRevision, puntajeObtenido null, puntajeParcial 70, correccion {puntaje 30, evaluador, fecha}
  previous responsible  -> EVALUACION_NO_ENCONTRADA: La evaluación no existe
  new responsible, 10   -> PendienteRevision, puntajeParcial 50, correccion {puntaje 10, evaluador (the new one), fecha}
  verdict               -> {"estado":"Corregida","puntajeObtenido":50,"puntajeMaximo":100,"aprobada":false}
  score after verdict   -> TRANSICION_INVALIDA: No se puede calificar una evaluación en estado Corregida
  closed branch         -> INTENTO_CERRADO: El proceso se cerró y el test se canceló
  ```

### Observations stored encrypted

Not captured — that the row holds them encrypted is SQL, which only `test:int` proves. The spec is written
(`evaluaciones.int.spec.ts`, "correcting a test") and was not run: a person runs it before the epic merges.

## Database

```mermaid
erDiagram
  RESPUESTAS_CANDIDATO ||--o| CORRECCIONES_MANUALES : "scored by"
  USUARIOS ||--o{ CORRECCIONES_MANUALES : "scores"
  CORRECCIONES_MANUALES {
    uuid id PK "added"
    uuid respuesta_id FK "added"
    uuid evaluador_usuario_id FK "added"
    timestamptz fecha_correccion "added"
    text observaciones "added"
    integer puntaje_ajustado "added"
  }
```

- Not in the diagram: unique constraint `correcciones_respuesta_unique` on `respuesta_id`
- Totals: Tables 25→26 · columns 195→201 · indexes 9→9 · unique 11→12
