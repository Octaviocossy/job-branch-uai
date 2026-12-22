# Evidence — #63

> Captured: 2026-12-22
> Expected evidence: announced in the issue

## UI

Not captured — needs migration `0020_recordatorio_de_evaluacion`. The text of an expired evaluation is covered by
`apps/web/features/evaluaciones/evaluacion-view.test.tsx`.

## Backend

All three spec files ran together: `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/evaluaciones/domain/evaluacion-tecnica.spec.ts src/modules/evaluaciones/application/jobs/evaluaciones.job.spec.ts src/modules/notificaciones/application/listeners/listeners.spec.ts --reporter=verbose` — 3 files, 64 tests passed.

The values under "Returned" are the ones those tests assert.

### An overdue test expires with its Hito

- Test: `ponerAlDia > expires one not started exactly at its deadline, with a Hito by SYSTEM dated at the deadline` — passed
- Returned:

  ```
  estado: "Vencida"
  Hito: { tipo: "Evaluación vencida", autorId: null, momento: <fechaLimite>,
          observaciones: "Venció el 30/12/2026, 23:59 sin que se iniciara." }
  one second earlier: "Asignada", no Hito · closed branch: "Archivada", no Hito · second call: no Hito
  ```

### The job closes once and survives a failure

- Test: `EvaluacionesJob > expires an overdue test with its Hito and one notice, however many times it runs`, `> does the work once when two runs overlap`, `> still sends the reminders when the sweep fails` — passed
- Returned:

  ```
  two runs: estado "Vencida", one "evaluacion.vencida" { evaluacionId: "evaluacion-1", recruiterUsuarioId: "recruiter-1", … }
  overlapping runs: one search, one claim, one event
  sweep rejects: "evaluacion.por-vencer" still emitted for usuarioId "postulante-1"
  ```

### Notices

- Test: `EvaluacionListener > reminds the Postulante of the deadline…`, `> tells the Recruiter, and not the Postulante, that a test expired` — passed
- Returned:

  ```
  p1  EVALUACION_PENDIENTE  e1:recordatorio  "Tu test vence pronto: Backend"
      'Tenés tiempo hasta el 30/12/2026, 23:59 para rendir "Frontend semi senior" de Acme.'
  r1  RESULTADO_EVALUACION  e1:vencida       "Test vencido: Backend"
      'Ana Pérez no inició "Frontend semi senior" a tiempo.'
  ```

### The follow-up ignores the reminder

Not captured — it is SQL, which only `test:int` proves. The specs are written
(`drizzle-followup.repository.int.spec.ts`, `evaluaciones.int.spec.ts`) and were not run: a person runs them before
the epic merges.

## Database

```mermaid
erDiagram
  applications ||--o{ recordatorios : has
  applications ||--o{ evaluaciones_tecnicas : has
  evaluaciones_tecnicas |o--o| recordatorios : "deadline reminder"
  applications {
    uuid id PK
  }
  evaluaciones_tecnicas {
    uuid id PK
    uuid rama_id FK
  }
  recordatorios {
    uuid id PK
    uuid rama_id FK
    date fecha_vencimiento
    integer dias_inactividad
    text estado
    uuid evaluacion_id FK "added"
  }
```

- Not in the diagram: unique constraint `recordatorios_evaluacion_id_unique` on `recordatorios.evaluacion_id`
- Totals: Tables 24→24 · columns 187→188 · indexes 9→9 · unique constraints 9→10
