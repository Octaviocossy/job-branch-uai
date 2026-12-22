# Evidence — #61

> Captured: 2026-12-22
> Expected evidence: announced in the issue

## UI

Not captured — needs migration `0017_plantillas_test` (and `0018_otorgar_evaluaciones`), and starting the API would change the shared permission catalog

## Backend

### Publishing a complete draft returns the published template

- Test: `PublicarPlantillaUseCase > publishes a template with no other version active` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/application/use-cases/plantillas.use-cases.spec.ts --reporter=verbose` — passed (16/16 in the file)
- Returned (from a throwaway, uncommitted call of `PublicarPlantillaUseCase` over the in-memory catalog of the test doubles; `preguntas` reduced to its count):

  ```
  {"id":"plantilla-1","titulo":"Frontend semi senior","version":"1.0","estado":"Activa","modalidad":"Mixta",
   "tecnologias":["React"],"duracionMinutos":45,"puntajeAprobacion":60,"puntajeTotal":100,"cantidadPreguntas":2,
   "descripcion":null,"fechaPublicacion":"2026-12-22T15:51:12.584Z","preguntas":2}
  ```

### Publishing an incomplete draft returns every problem at once

- Test: `PlantillaTest > publicar > reports everything to fix at once, and stays a draft` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/domain/plantilla-test.spec.ts --reporter=verbose` — passed (38/38 in the file)
- Returned (same throwaway call, over a draft with no technology, a cut of 200 out of 100 points, a multiple-choice question without options and a code item without a rubric; the HTTP filter answers it as 400):

  ```
  {"codigo":"PLANTILLA_INCOMPLETA",
   "message":"La plantilla no cumple las condiciones para estar publicada",
   "problemas":[
    {"campo":"tecnologias","mensaje":"Elegí al menos una tecnología"},
    {"campo":"puntajeAprobacion","mensaje":"El puntaje de aprobación no puede superar los 100 puntos de la plantilla"},
    {"campo":"preguntas.0","mensaje":"Necesita al menos dos opciones"},
    {"campo":"preguntas.0","mensaje":"Marcá exactamente una opción correcta"},
    {"campo":"preguntas.1","mensaje":"Escribí la rúbrica"}]}
  ```

## Database

```mermaid
erDiagram
  plantillas_test ||--o{ preguntas : "has"
  preguntas ||--o{ opciones_respuesta : "has"
  plantillas_test {
    uuid id PK "added"
    text titulo "added"
    text descripcion "added"
    text_array tecnologias "added"
    integer duracion_minutos "added"
    integer puntaje_aprobacion "added"
    text version "added"
    boolean activa "added"
    timestamptz fecha_publicacion "added"
    uuid familia_id "added"
    timestamptz fecha_creacion "added"
  }
  preguntas {
    uuid id PK "added"
    uuid plantilla_id FK "added"
    text tipo "added"
    text enunciado "added"
    integer puntaje "added"
    integer orden "added"
    text tecnologia "added"
    text lenguaje "added"
    text rubrica "added"
    text plantilla_codigo "added"
  }
  opciones_respuesta {
    uuid id PK "added"
    uuid pregunta_id FK "added"
    text texto "added"
    boolean es_correcta "added"
    integer orden "added"
  }
```

- Not in the diagram: unique index `plantillas_test_version_unique` on (`familia_id`, `version`); partial unique index `plantillas_test_activa_unique` on (`familia_id`) where `activa`; both foreign keys delete on cascade; data migration `0018_otorgar_evaluaciones` grants the group "Evaluaciones técnicas" to every existing Recruiter
- Totals: Tables 20→23 · columns 148→174 · indexes 5→7
