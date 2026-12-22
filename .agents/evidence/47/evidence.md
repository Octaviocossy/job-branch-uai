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

The returns below come from a throwaway invocation of the use cases and of `puedeLeer` over a repository double, deleted after the capture.

### Recording a Hito (`AddHitoUseCase`, behind `POST /branches/:id/hitos`)

- Test: `AddHitoUseCase`, its 12 cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/application/use-cases/add-hito.use-case.spec.ts --reporter=verbose` — passed
- Returned for a `Candidato Rechazado` on an open branch, then for the three refusals (`null` is the controller's 404):

  ```
    event hito.created
  add-hito: {"status":"Rechazado"}
  add-hito on a finished process refused: POSTULACION_FINALIZADA "El proceso ya terminó: no admite nuevos hitos."
  add-hito on an archived branch refused: POSTULACION_ARCHIVADA "Esta postulación está archivada."
  add-hito by the other party: null
  ```

### Archiving (`ArchiveBranchUseCase`, behind `POST /branches/:id/archive`)

- Test: `ArchiveBranchUseCase`, its 7 cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/application/use-cases/archive-branch.use-case.spec.ts --reporter=verbose` — passed
- Returned for a branch in `RRHH`, then for one archived already:

  ```
    event branch.archived hitoId=h3
  archive-branch: {"status":"RRHH","archived":true}
  archive-branch twice refused: POSTULACION_ARCHIVADA "Esta postulación está archivada."
  ```

### Who reads a Hito's text (`puedeLeer`)

- Test: `puedeLeer`, its 18 cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/domain/visibilidad-hito.spec.ts --reporter=verbose` — passed
- Returned:

  ```
  written by the Postulante: Postulante reads=true Recruiter reads=false
  written by the Recruiter: Postulante reads=false Recruiter reads=true
  written by SYSTEM: Postulante reads=true Recruiter reads=true
  written by the Recruiter (Asignación de responsable): Postulante reads=true Recruiter reads=true
  ```

Not observed: that the SQL keeps the status when archiving, orders two Hitos of one transaction and leaves the other party's text out of what the API returns. The adapter and end-to-end tests for that are written and were not run (they need the test Postgres). Neither migration was applied to any database, and the seed was type-checked but not run.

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

- Not in the diagram: `registrado_en` defaults to `clock_timestamp()`; `0010_hito_audit` fills a null `tipo` with `Postulación` before requiring it. No index, policy, function or trigger changes.
- Totals: Tables 20→20 · columns 142→142 · indexes 5→5 · unique 8→8
