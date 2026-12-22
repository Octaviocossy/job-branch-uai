# Evidence — #47

> Captured: 2026-12-22
> Expected evidence: announced in issue #47

## UI

Not captured — needs migration 0010_hito_audit (and 0011_hito_drop_note). These component tests stand in until a person looks at the screens after the epic:

- Timeline with type, execution date, issuer and server time: `HitoTimeline > shows each Hito's type, execution date, issuer and server time`
- A rejection asks for observations: `AddHitoForm > asks for observations on a rejection`
- The archive dialog asks for a reason: `ArchiveBranchDialog > needs a reason, then archives and closes`
- An archived branch reads "Archivada" beside its status: `BranchesView > marks an archived branch beside its status, without ghosting or a second archiving`

## Backend

The returns below come from a throwaway script, deleted after the capture, that ran the real use cases and the Drizzle repository against a disposable Postgres container holding made-up data. The container was removed afterwards; no shared database was touched. Objects are written on fewer lines.

### Recording a Hito (`AddHitoUseCase`, behind `POST /branches/:id/hitos`)

- Test: `AddHitoUseCase`, its 12 cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/application/use-cases/add-hito.use-case.spec.ts --reporter=verbose` — passed
- Returned: the new Hito, then each refusal (`null` is the controller's 404):

  ```
  add-hito: status=RRHH
  { "tipo": "RRHH", "date": "2026-12-22", "status": "RRHH", "daysInStage": 0,
    "registradoEn": "2026-12-22T06:08:07.242Z", "observaciones": "Buena comunicación",
    "emisor": { "usuarioId": "00000000-0000-4000-8000-000000000002", "nombre": "Rita Recruiter" } }
  add-hito by the Postulante: null
  add-hito once archived: POSTULACION_ARCHIVADA "Esta postulación está archivada."
  add-hito on a finished process: POSTULACION_FINALIZADA "El proceso ya terminó: no admite nuevos hitos."
  repository write that skips the use case's check: null
  status afterwards: Rechazado
  ```

### Archiving (`ArchiveBranchUseCase`, behind `POST /branches/:id/archive`)

- Test: `ArchiveBranchUseCase`, its 7 cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/application/use-cases/archive-branch.use-case.spec.ts --reporter=verbose` — passed
- Returned for a branch in `RRHH`, then for one archived already:

  ```
  archive-branch: status=RRHH archived=true
  { "tipo": "Archivo", "date": "2026-12-22", "status": "RRHH",
    "registradoEn": "2026-12-22T06:08:07.251Z", "observaciones": "Búsqueda cancelada",
    "emisor": { "usuarioId": "00000000-0000-4000-8000-000000000002", "nombre": "Rita Recruiter" } }
  archive-branch twice: POSTULACION_ARCHIVADA "Esta postulación está archivada."
  ```

### Who reads a Hito's text

- Test: `puedeLeer`, its 18 cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/domain/visibilidad-hito.spec.ts --reporter=verbose` — passed
- Returned by the repository for the same branch, to each party:

  ```
  Postulante reads:
    Postulación · Pat Postulante · (no text)
    Asignación de responsable · SYSTEM · Responsable: Rita Recruiter, quien publicó la vacante.
    RRHH · Rita Recruiter · (no text)
    Archivo · Rita Recruiter · (no text)
  Recruiter reads:
    Postulación · Pat Postulante · (no text)
    Asignación de responsable · SYSTEM · Responsable: Rita Recruiter, quien publicó la vacante.
    RRHH · Rita Recruiter · Buena comunicación
    Archivo · Rita Recruiter · Búsqueda cancelada
  ```

### Rows written before the migration

- Test: none — rows of the old shape were inserted after `0009`, then `0010_hito_audit` and `0011_hito_drop_note` ran over them in one transaction
- Returned by the repository:

  ```
  branch archived before the migration: status=RRHH archived=true
    2024-02-15 · Postulación · Enviado · Pat Postulante · (no text)
    2024-02-20 · RRHH · RRHH · Pat Postulante · Nota del postulante
    2024-03-01 · Archivo · RRHH · Pat Postulante · (no text)
    2024-03-01 · Archivo · RRHH · Pat Postulante · (no text)
  published branch from before, Postulante reads: [null,"Texto viejo del postulante",null]
  published branch from before, Recruiter reads: [null,null,"Motivo del recruiter"]
  ```

Not observed: the HTTP routes, so what the API returns is still to be proven. The adapter and end-to-end tests are written and were not run; they are to run before the epic is merged. The seed was type-checked but not run.

## Database

```mermaid
erDiagram
  applications ||--o{ hitos : "rama_id"
  usuarios |o--o{ hitos : "autor_id"
  hitos ||--o{ feedback : "hito_id"
  hitos {
    uuid id PK
    uuid rama_id FK
    date date
    text status
    int days_in_stage
    text tipo "changed"
    date fecha_recordatorio_follow_up
    text observaciones
    uuid autor_id FK
    timestamptz registrado_en "added"
    text note "dropped"
  }
```

- Not in the diagram: `registrado_en` defaults to `clock_timestamp()`. Before requiring `tipo`, `0010_hito_audit` rewrites existing rows: server time from the execution date, a missing issuer set to the branch's Postulante, a type, and the old `Archivado` status replaced by the previous one with `archived` set. No index, policy, function or trigger changes.
- Totals: Tables 20→20 · columns 142→142 · indexes 5→5 · unique 8→8
