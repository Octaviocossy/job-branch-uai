# Evidence — #62

> Captured: 2026-12-22
> Expected evidence: announced in issue #62

## UI

Not captured — needs migration 0019_evaluaciones_tecnicas, and starting the API would change the shared permission catalog (the screens are covered by the component tests under `apps/web/features/evaluaciones/`).

## Backend

The returns below were observed with in-memory doubles, from throwaway specs that called the real classes and were deleted afterwards. The integration and e2e specs were written and **not run**.

### Assigning a template to a branch

- Test: `AsignarEvaluacionUseCase > assigns the template to the branch, and tells once it is stored who has to take it` in `evaluaciones.use-cases.spec.ts` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/application/use-cases/evaluaciones.use-cases.spec.ts` — 22 passed
- Returned (input deadline `2099-01-31T23:59:00-03:00`):

  ```
  { "id": "d3e6b9a0-…", "ramaId": "rama-1",
    "plantilla": { "titulo": "Frontend semi senior", "version": "1.0", "tecnologias": ["React"],
                   "duracionMinutos": 45, "puntajeAprobacion": 60, "cantidadPreguntas": 2 },
    "puesto": "Frontend Engineer", "empresa": "Mercado Libre", "postulante": "Ana Pérez",
    "estado": "Asignada", "fechaLimite": "2099-02-01T02:59:00.000Z",
    "fechaInicio": null, "fechaEntrega": null, "fechaVeredicto": null,
    "puntajeMaximo": 100, "puntajeObtenido": null, "aprobada": null, "puedeCorregir": true, … }
  ```

### Refusals

- Test: same spec file and command
- Returned (code and message):

  ```
  another Recruiter      -> RAMA_NO_ENCONTRADA: La rama no existe
  rejected branch        -> PROCESO_CERRADO: El proceso se encuentra cerrado
  same template pending  -> EVALUACION_VIGENTE: Ya existe una evaluación en curso para esta plantilla
  template not active    -> PLANTILLA_NO_ACTIVA: La plantilla ya no está activa
  past deadline          -> FECHA_LIMITE_INVALIDA: La fecha límite tiene que ser posterior a este momento
  ```

### Transition table of EvaluacionTecnica

- Test: `estado-evaluacion.spec.ts` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/domain/estado-evaluacion.spec.ts` — 80 passed
- Returned (accepted actions per state; every other action throws `TRANSICION_INVALIDA`):

  ```
  Asignada (unfinished):             iniciar>EnCurso, vencer>Vencida, archivar>Archivada
  EnCurso (unfinished):              responder>EnCurso, entregar>Entregada, archivar>Archivada
  Entregada (unfinished):            corregirAutomaticamente>CorreccionAutomatica, archivar>Archivada
  CorreccionAutomatica (unfinished): enviarARevision>PendienteRevision, emitirVeredicto>Corregida, archivar>Archivada
  PendienteRevision (unfinished):    calificar>PendienteRevision, emitirVeredicto>Corregida, archivar>Archivada
  Corregida (finished):              archivar>Archivada
  Vencida (finished):                archivar>Archivada
  Archivada (finished):              none
  ```

### The notice to the Postulante

- Test: `EvaluacionListener > tells the Postulante that they have a test to take, and until when` in `listeners.spec.ts` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/notificaciones/application/listeners/listeners.spec.ts` — 17 passed
- Returned (what the listener hands to `EmitirNotificacionUseCase`):

  ```
  { "usuarioId": "postulante-1", "tipo": "EVALUACION_PENDIENTE",
    "tipoOrigen": "Evaluacion", "idOrigen": "evaluacion-1",
    "claveEvento": "evaluacion-1:asignada",
    "titulo": "Tenés un test para rendir: Frontend Engineer",
    "mensaje": "Mercado Libre te asignó \"Frontend semi senior\". Tenés tiempo hasta el 31/01/2099, 23:59." }
  ```

### Editing an assigned template

- Test: `a template already assigned > refuses to be edited, and changes nothing (PLANTILLA_EN_USO)` in `plantilla-test.spec.ts` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/domain/plantilla-test.spec.ts --reporter=verbose` — passed
- Returned:

  ```
  PLANTILLA_EN_USO: La plantilla ya tiene evaluaciones asignadas: derivá una nueva versión
  ```

## Database

```mermaid
erDiagram
  applications ||--o{ evaluaciones_tecnicas : "rama_id"
  plantillas_test ||--o{ evaluaciones_tecnicas : "plantilla_id"
  usuarios ||--o{ evaluaciones_tecnicas : "recruiter_usuario_id"
  applications {
    uuid id PK
  }
  plantillas_test {
    uuid id PK
  }
  usuarios {
    uuid id PK
  }
  evaluaciones_tecnicas {
    uuid id PK "added"
    uuid rama_id FK "added"
    uuid plantilla_id FK "added"
    uuid recruiter_usuario_id FK "added"
    timestamptz fecha_asignacion "added"
    timestamptz fecha_limite "added"
    timestamptz fecha_inicio "added"
    timestamptz fecha_entrega "added"
    timestamptz fecha_veredicto "added"
    text estado "added"
    integer puntaje_obtenido "added"
    integer puntaje_maximo "added"
    boolean aprobada "added"
  }
```

- Not in the diagram: index `evaluaciones_rama_idx` (`rama_id`); partial unique index `evaluaciones_vigente_unique` (`rama_id`, `plantilla_id`) where `estado` is `Asignada` or `EnCurso`. Migration `0019_evaluaciones_tecnicas.sql` was generated and not applied.
- Totals: Tables 23→24 · columns 174→187 · indexes 7→9 (unique constraints 9→9)
