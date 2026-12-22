# Evidence — #45

> Captured: 2026-12-22
> Expected evidence: announced in issue #45

## UI

Not captured — starting the API would change the shared permission catalog; the component tests of `vacantes-view` stand in until a person looks at it after the epic

## Backend

### Listing the published Vacantes (`ListarVacantesUseCase`, behind `GET /vacantes`)

- Test: `ListarVacantesUseCase > asks for the criteria, today in Argentina and the caller, and maps what comes back` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/publicaciones/application/use-cases/vacantes.use-cases.spec.ts --reporter=verbose` — passed
- Returned by a throwaway invocation of the use case over a repository double, with the clock at `2026-12-22T01:00:00Z` (`descripcion`, `rangoSalarial`, `empresaId` and `fechaCierre` left out of the item):

  ```
  repository asked with: [{"tecnologias":["Node.js"],"modalidad":"Remoto"},"2026-12-21","p1"]
  {"items":[{"id":"v1","recruiterUsuarioId":"recruiter-1","titulo":"Backend Engineer","modalidad":"Remoto",
    "seniority":"Senior","estado":"Publicada","fechaVencimiento":"2099-01-01",
    "tecnologiasRequeridas":["Node.js","PostgreSQL"],"fechaPublicacion":"2026-12-01T12:00:00.000Z",
    "empresa":"Acme","recruiterNombre":"Rita","ramaPropiaId":"rama-1"}]}
  ```

### Who holds `vacante.list`

- Test: `PostulanteMatrizFactory` and `RecruiterMatrizFactory` code lists, and the endpoint audit (64 codes, 64 handlers) — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/security/application/factories/matriz-permisos.factory.spec.ts src/common/guards/endpoint-permissions.audit.spec.ts --reporter=verbose` — passed
- Returned for each role's default roots by the same throwaway invocation:

  ```
  vacante.list postulante=true
  vacante.list recruiter=false
  vacante.list administrador=false
  ```

Not observed: the SQL that leaves out unpublished, expired and external rows, and the 200 and 403 of `GET /vacantes` over HTTP. Their adapter and end-to-end tests are written and were not run (they need the test Postgres).

## Database

Not applicable
