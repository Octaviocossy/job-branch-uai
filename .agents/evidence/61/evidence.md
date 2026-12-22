# Evidence — #61

> Captured: 2026-12-22
> Expected evidence: announced in the issue

## UI

Not captured — needs migration `0017_plantillas_test` (and `0018_otorgar_evaluaciones`), and starting the API would change the shared permission catalog

## Backend

The returns below come from one throwaway, uncommitted script: the compiled controllers over HTTP, with an in-memory catalog, both guards open and no database. It shows the use cases and the error filters, not the permissions or the SQL.

### Publishing a complete draft returns the published template

- Test: `PublicarPlantillaUseCase > publishes a template with no other version active` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/application/use-cases/plantillas.use-cases.spec.ts --reporter=verbose` — passed (16/16 in the file)
- Returned by `POST /plantillas/:id/publicar` (`preguntas` reduced to its count):

  ```
  200 {"id":"803cb24c-8c26-460b-8cad-cd25b9abea79","titulo":"Frontend semi senior","version":"1.0","estado":"Activa",
   "modalidad":"Mixta","tecnologias":["React"],"duracionMinutos":45,"puntajeAprobacion":60,"puntajeTotal":100,
   "cantidadPreguntas":2,"descripcion":null,"fechaPublicacion":"2026-12-22T16:06:58.732Z","preguntas":2}
  ```

### Publishing an incomplete draft returns every problem at once

- Test: `publicar > reports everything to fix at once, and stays a draft` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/domain/plantilla-test.spec.ts --reporter=verbose` — passed (38/38 in the file)
- Returned by `POST /plantillas/:id/publicar`, over a draft with no technology, a cut of 200 out of 100 points, a multiple-choice question without options and a code item without a rubric:

  ```
  400 {"statusCode":400,"message":"La plantilla no cumple las condiciones para estar publicada",
   "codigo":"PLANTILLA_INCOMPLETA","problemas":[
    {"campo":"tecnologias","mensaje":"Elegí al menos una tecnología"},
    {"campo":"puntajeAprobacion","mensaje":"El puntaje de aprobación no puede superar los 100 puntos de la plantilla"},
    {"campo":"preguntas.0","mensaje":"Necesita al menos dos opciones"},
    {"campo":"preguntas.0","mensaje":"Marcá exactamente una opción correcta"},
    {"campo":"preguntas.1","mensaje":"Escribí la rúbrica"}]}
  ```

### A template that is missing or in the wrong state is refused

- Test: `DomainRuleErrorFilter > answers with the subclass's status, the message, the codigo and the rule's data` — `pnpm --filter api exec vitest run -c vitest.config.ts src/common/filters/domain-rule-error.filter.spec.ts --reporter=verbose` — passed (2/2 in the file)
- Returned by `GET /plantillas/<unknown id>`, then by publishing an Activa again:

  ```
  404 {"statusCode":404,"message":"La plantilla no existe","codigo":"PLANTILLA_NO_ENCONTRADA"}
  409 {"statusCode":409,"message":"No se puede publicar una plantilla en estado Activa","codigo":"TRANSICION_INVALIDA"}
  ```

### Vacancy errors answer as before through the shared filter

- Test: none names `PublicacionesErrorFilter` in the unit tier; the same script, with a route that throws each error
- Returned:

  ```
  404 {"statusCode":404,"message":"La vacante no existe o no está disponible","codigo":"VACANTE_NO_ENCONTRADA"}
  400 {"statusCode":400,"message":"Faltan datos para publicar la vacante: titulo","codigo":"VACANTE_INCOMPLETA","campos":["titulo"]}
  409 {"statusCode":409,"message":"La vacante tiene 2 ramas activas que seguirán su curso","codigo":"RAMAS_ACTIVAS","ramasActivas":2}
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
