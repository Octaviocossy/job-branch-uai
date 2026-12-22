# Evidence — #46

> Captured: 2026-12-22
> Expected evidence: announced in issue #46

## UI

Not captured — starting the API would change the shared permission catalog. These component tests stand in until a person looks at the screens after the epic:

- `/branches/<published>` as its Postulante: `BranchDetailView by kind of branch > offers no action to the Postulante of a published branch, who sees the Recruiter and can chat`
- `/publicaciones` with "Agregar candidato" open: `PublicacionesView > opens the candidates from a Publicada vacancy` and the `AgregarCandidatoDialog` cases

## Backend

### A Recruiter adds a candidate (`AgregarCandidatoUseCase`, behind `POST /vacantes/:id/candidatos`)

- Test: `AgregarCandidatoUseCase > returns the new branch and announces it to the Postulante, after persisting it`, and its three refusal cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/application/use-cases/agregar-candidato.use-case.spec.ts --reporter=verbose` — passed
- Returned by a throwaway invocation of the use case over a repository double:

  ```
    event hito.created autorId=r1 estadoAnterior=null
  agregar-candidato: {"id":"b1","company":"Acme","role":"Backend Engineer","status":"Enviado","cvVersion":"v2.0"}
  agregar-candidato refused: SIN_PERFIL_SALIDA "Ese candidato no tiene un perfil de salida."
  ```

### Cloning into another target (`CloneBranchUseCase`, behind `POST /branches/:id/clone`)

- Test: `CloneBranchUseCase`, its three cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/application/use-cases/clone-branch.use-case.spec.ts --reporter=verbose` — passed
- Returned by the same throwaway invocation (`null` is the controller's 404):

  ```
    event hito.created autorId=r1 estadoAnterior=null
  clone-branch: {"id":"b2","company":"Acme","role":"Backend Engineer","status":"Enviado","cvVersion":"v2.0"}
  clone-branch by the other party: null
  ```

### Which CvVersion can back a branch (`validarPostulacion`, `esCvUtilizable`)

- Test: `validarPostulacion > rejects a CV whose estado is borrador` / `archivado` and `esCvUtilizable` for the four states — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/domain/postulacion.spec.ts --reporter=verbose` — passed
- Returned by the same throwaway invocation:

  ```
  validarPostulacion disponible: accepted
  validarPostulacion seleccionado_salida: accepted
  validarPostulacion borrador: CV_NO_DISPONIBLE "Esa versión de CV no se puede usar: tiene que tener un archivo y no estar archivada."
  validarPostulacion archivado: CV_NO_DISPONIBLE "Esa versión de CV no se puede usar: tiene que tener un archivo y no estar archivada."
  ```

Not observed: which party the SQL lets write to a branch, that a clone keeps the Postulante and the CvVersion, that creating by hand refuses an unusable CvVersion, and the two new endpoints over HTTP. Their adapter and end-to-end tests are written and were not run (they need the test Postgres).

## Database

Not applicable
