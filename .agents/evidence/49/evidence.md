# Evidence — #49

> Captured: 2026-12-22
> Expected evidence: announced in issue #49

## UI

Not captured — needs migration 0014_cv_documents. The API was not started: starting it would also change the shared permission catalog. These component tests stand in until a person looks at the screens after the epic.

`/profiles`, as a Postulante, with used, unused and archived versions:

- `ProfilesView > says a version without applications has none, instead of showing a 0% ROI`
- `ProfilesView > offers the upload only on a version that no application uses`
- `ProfilesView > asks before archiving, and warns when the version is the Output Profile`
- `ProfilesView > lists an archived version apart, with only the actions to unarchive and open it`
- `ProfilesView > downloads the file under the name it was uploaded with`
- `CvVersionDialog > keeps the name and the letter of a used version read-only, and still saves its focus`
- `CvVersionDialog > removes the letter of a version by sending null`

`/branches?cvVersion=<id>` and `/branches/<id>`:

- `BranchesView > lists only the branches of the CV version in the URL, and offers to remove the filter`
- `BranchDetailView by kind of branch > lets the responsible Recruiter save the CV under the Postulante's name`
- `BranchDetailView by kind of branch > offers no CV to open to the Postulante of a published branch`
- `BranchDetailView by kind of branch > shows the cover letter sent with the branch, keeping its lines`

## Backend

The returns below come from a throwaway spec, deleted after the capture, that ran the real cipher and use cases with in-memory doubles for the repositories and made-up data. No database and no HTTP route took part. The four named spec files passed, 29 tests: `pnpm --filter api exec vitest run -c vitest.config.ts <spec> --reporter=verbose`.

### Encryption (`Cipher`)

- Test: `Cipher`, its 11 cases (`src/shared/crypto/cipher.spec.ts`) — passed
- Returned:

  ```
  stored (base64, first 40): AZFBGnDOgpj7zGnWK3KwjQ5iQM1YIvmuAp5jFBmf
  stored contains the text: false
  decrypted: Estimados: me interesa la posición.
  altered byte: Unsupported state or unable to authenticate data
  another key: Unsupported state or unable to authenticate data
  ```

### Editing and uploading on a used version (`PATCH /cv-versions/:id`, `POST /cv-versions/:id/file`)

- Test: `UpdateCvVersionUseCase` and `UploadCvFileUseCase`, including their `RF07:` cases — passed
- Returned for a version with one Application:

  ```
  update name:   { "statusCode": 409, "codigo": "CV_EN_USO", "message": "Esta versión ya se usó en una postulación: para cambiar el nombre, la carta o el archivo, creá una nueva." }
  update letter: the same 409 CV_EN_USO
  update focus:  { "id": "cv1", "name": "v1", "focus": "Data", …, "rendimiento": { "applications": 1, "interviews": 0 } }
  upload:        the same 409 CV_EN_USO
  updateFile calls: 0
  ```

### The CV of a branch (`GET /branches/:id/cv`)

- Test: `GetBranchCvUseCase`, its 3 cases — passed
- Returned (the route answers 404 for `null`):

  ```
  responsible recruiter: { "nombre": "cv.pdf", "tipo": "application/pdf", "contenido": "pdf-bytes" }
  another recruiter:     null
  ```

Not observed: the HTTP routes and the SQL. The adapter and end-to-end tests are written and were not run; they are to run before the epic is merged. The seed was type-checked but not run; its demo PDF builder was run on its own and the page rendered.

## Database

```mermaid
erDiagram
  usuarios ||--o{ cv_versions : owns
  vacantes |o--o{ cv_versions : "snapshot of"
  cv_versions ||--o{ applications : "sent with"
  cv_versions {
    uuid id PK
    uuid usuario_id FK
    text name
    text focus
    text_array tags
    boolean es_perfil_salida
    text estado
    bytea archivo_cv
    text archivo_nombre "added"
    text archivo_tipo "added"
    text carta_presentacion "added"
    integer tamanio_bytes
    timestamptz created_at
    uuid snapshot_vacante_id FK
  }
```

- Not in the diagram: None. `archivo_cv` keeps its type; its content is now encrypted by the application, as is `carta_presentacion`.
- Totals: Tables 20→20 · columns 143→146 · indexes 5→5
