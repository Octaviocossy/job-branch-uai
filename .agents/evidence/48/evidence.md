# Evidence — #48

> Captured: 2026-12-22
> Expected evidence: announced in issue #48

## UI

Not captured — needs migration 0012_recruiter_linkedin (and 0013_otorgar_contacto_y_ramas). The API was not started: starting it would also change the shared permission catalog. These component tests stand in until a person looks at the screens after the epic.

`/admin/ramas`, as the Administrador:

- `RamasAdminView > shows the active branches first, and the archived ones or all of them on demand`
- `RamasAdminView > reassigns to the chosen Recruiter, offering everyone but the current one`
- `RamasAdminView > offers no reassignment on an external branch`
- `RamasAdminView > reactivates only after confirming`

`/configuracion/datos`, as a Recruiter:

- `MisDatosView > shows the name and the email of the account, which are not edited here`
- `MisDatosView > saves the LinkedIn that was typed`
- `MisDatosView > sends null when the field is emptied`
- `MisDatosView > refuses an http address without calling the API`

## Backend

The returns below come from a throwaway spec, deleted after the capture, that ran the real use cases and listener with in-memory doubles for the repositories and made-up data. No database and no HTTP route took part. Objects are written on fewer lines.

### Reassigning (`ReasignarRamaUseCase`, behind `POST /admin/branches/:id/reassign`)

- Test: `ReasignarRamaUseCase`, its 8 cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/application/use-cases/reasignar-rama.use-case.spec.ts --reporter=verbose` — passed
- Returned: the branch summary, the Hito handed to the repository, then each refusal:

  ```
  reassign ok:
    { "id": "b1", "company": "Acme", "role": "Backend", "status": "RRHH",
      "appliedDate": "2026-12-01", "lastUpdated": "2026-12-22",
      "postulante": { "usuarioId": "postulante", "nombre": "Juana Paz", "email": "juana@mail.test" },
      "responsable": { "usuarioId": "recruiter-bruno", "nombre": "Bruno Sosa", "email": "bruno@acme.test" },
      "archived": false }
  Hito: { "tipo": "Asignación de responsable", "date": "2026-12-22", "status": "RRHH",
          "observaciones": "De Ana Ruiz a Bruno Sosa" }
  reassign external:        POSTULACION_EXTERNA "Es una postulación externa: no tiene reclutador para reasignar."
  reassign archived:        POSTULACION_ARCHIVADA "Esta postulación está archivada."
  reassign not a recruiter: RECRUITER_INVALIDO "La persona elegida no es un reclutador."
  reassign same person:     RECRUITER_SIN_CAMBIOS "Esa persona ya es la responsable."
  ```

### Reactivating (`ReactivarRamaUseCase`, behind `POST /admin/branches/:id/reactivate`)

- Test: `ReactivarRamaUseCase`, its 7 cases — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches/application/use-cases/reactivar-rama.use-case.spec.ts --reporter=verbose` — passed
- Returned for an archived branch, then for an active one:

  ```
  reactivate ok:
    { "id": "b1", "company": "Acme", "role": "Backend", "status": "RRHH",
      "appliedDate": "2026-12-01", "lastUpdated": "2026-12-22",
      "postulante": { "usuarioId": "postulante", "nombre": "Juana Paz", "email": "juana@mail.test" },
      "responsable": { "usuarioId": "recruiter-ana", "nombre": "Ana Ruiz", "email": "ana@acme.test" },
      "archived": false }
  reactivate active: POSTULACION_ACTIVA "La postulación ya está activa."
  ```

### Who hears of a reassignment (`CambioEstadoRamaListener`)

- Test: `CambioEstadoRamaListener > tells the new Recruiter and the Postulante of a reassignment, and nobody else` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/notificaciones/application/listeners/listeners.spec.ts --reporter=verbose` — passed
- Returned: the two notices asked for; none for the previous Recruiter:

  ```
  { "usuarioId": "recruiter-bruno", "titulo": "Te asignaron una postulación: Backend",
    "mensaje": "Quedaste a cargo de una postulación a Acme." }
  { "usuarioId": "postulante", "titulo": "Cambió tu reclutador: Backend",
    "mensaje": "Bruno Sosa quedó a cargo de tu postulación a Acme." }
  ```

Not observed: the HTTP routes and the SQL, including the refusal to reactivate a second active branch on the same vacancy. The adapter and end-to-end tests are written and were not run; they are to run before the epic is merged. The seed was type-checked but not run.

## Database

```mermaid
erDiagram
  usuarios ||--o| personas : "usuario_id"
  personas ||--o{ persona_componentes : "persona_id"
  personas {
    uuid id PK
    uuid usuario_id FK
    text tipo
    text puesto_corporativo
    text per_nombre
    text per_apellido
    date fecha_contratacion
    text linkedin "added"
    text_array habilidades_master
  }
```

- Not in the diagram: `0013_otorgar_contacto_y_ramas` changes data only. It inserts two permission groups into `componentes` and grants them in `persona_componentes` to the Recruiters and Administradores that already exist. No index, policy, function or trigger changes.
- Totals: Tables 20→20 · columns 142→143 · indexes 5→5 · unique 8→8
