# Evidence — #64

> Captured: 2026-12-22
> Expected evidence: announced in the issue

## UI

Not captured — needs migrations `0021_respuestas_candidato` and `0022_otorgar_rendicion`, and starting the API would
change the shared permission catalog. The screen is covered by
`apps/web/features/evaluaciones/rendir-evaluacion-view.test.tsx` (15 tests, passed), and the start dialog and the
outcome by `evaluacion-view.test.tsx`.

## Backend

Both spec files ran together: `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/domain/evaluacion-tecnica.spec.ts src/modules/evaluaciones/application/use-cases/rendicion.use-cases.spec.ts --reporter=verbose` — 2 files, 80 tests passed.

The values under "Returned" were printed by a throwaway spec that ran the same use cases over the same in-memory
doubles (removed afterwards): start, save one option, read the attempt, deliver.

### A saved answer tells the time left

- Test: `taking a test > starts the server's clock, saves each answer and tells the time left` — passed
- Returned:

  ```
  { "fechaRespuesta": "2026-12-22T12:00:00.000Z", "segundosRestantes": 2700 }
  ```

### The attempt carries no key

- Test: `invariant 31 > hands the Postulante neither which option is correct nor a rubric, during the attempt or after it` — passed
- Returned:

  ```
  { "evaluacionId": "evaluacion-1", "titulo": "Frontend semi senior", "version": "1.0", "segundosRestantes": 2700,
    "puesto": "Frontend Engineer", "empresa": "Mercado Libre",
    "preguntas": [
      { "id": "pregunta-1", "tipo": "opcion_multiple", "puntaje": 40, "tecnologia": "React", "respuesta": "opcion-1",
        "enunciado": "¿Qué hook memoiza un valor?",
        "opciones": [ { "id": "opcion-1", "texto": "useMemo" }, { "id": "opcion-2", "texto": "useEffect" } ] },
      { "id": "pregunta-2", "tipo": "codigo", "puntaje": 60, "tecnologia": null, "respuesta": null,
        "enunciado": "Implementá debounce", "lenguaje": "TypeScript", "plantillaCodigo": null } ] }
  ```

### Delivery corrects and, with no answered code, issues the verdict

- Test: `delivering > announces once the verdict issued on delivery`, `entregar > issues the verdict at once with every code item blank` — passed
- Returned:

  ```
  { "estado": "Corregida", "fechaEntrega": "2026-12-22T12:00:00.000Z", "fechaVeredicto": "2026-12-22T12:00:00.000Z",
    "puntajeObtenido": 40, "puntajeMaximo": 100, "aprobada": false }
  ```

### An overdue attempt is delivered with what was answered

- Test: `taking a test > refuses a late answer and keeps the delivery it caused` — passed
- Returned (the values the test asserts):

  ```
  IntentoCerradoError "El tiempo terminó: se entregó lo que habías respondido"
  stored: estado "Corregida", fechaEntrega 2026-12-22T12:45:00Z (the end of the attempt), puntajeObtenido 40
  one "evaluacion.corregida" { puntajeObtenido: 40, evaluadorId: null, … }
  ```

### The adapter and the HTTP routes

Not captured — only `test:int` and `test:e2e` prove them. The specs are written (`evaluaciones.int.spec.ts`,
`test/evaluaciones.e2e-spec.ts`, `test/permisos-por-rol.e2e-spec.ts`) and were not run: a person runs them before the
epic merges.

## Database

```mermaid
erDiagram
  evaluaciones_tecnicas ||--o{ respuestas_candidato : has
  preguntas ||--o{ respuestas_candidato : "answered by"
  evaluaciones_tecnicas {
    uuid id PK
  }
  preguntas {
    uuid id PK
  }
  respuestas_candidato {
    uuid id PK "added"
    uuid evaluacion_id FK "added"
    uuid pregunta_id FK "added"
    text contenido "added"
    timestamptz fecha_respuesta "added"
    integer puntaje_asignado "added"
    boolean requiere_revision "added"
  }
```

- Not in the diagram: unique constraint `respuestas_evaluacion_pregunta_unique` on
  `(evaluacion_id, pregunta_id)`. Migration `0022_otorgar_rendicion` changes data only: it adds the "Rendición de
  evaluaciones" permission group and gives it to every existing Postulante.
- Totals: Tables 24→25 · columns 188→195 · indexes 9→9 · unique constraints 10→11
