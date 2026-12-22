# Evidence — #39

> Captured: 2026-12-21
> Expected evidence: announced in issue #39

The database tiers ran with the project's own Vitest configs, migrations and `pg` driver against a
throwaway embedded PostgreSQL (PGlite), one per run, because Docker was off. They have not run
against the `postgres-test` container.

## UI

Not captured — starting the API would change the shared permission catalog. The chat screen is
covered by the first Backend record.

## Backend

### The web asks for an attachment through the guarded route, and only with `chat.viewAttachment`

- Test: `features/chat/application-chat.test.tsx` — `pnpm --filter web exec vitest run features/chat/application-chat.test.tsx --reporter=verbose` — passed
- Returned:

  ```
  ✓ requests an image through the guarded route and shows it from an object URL
  ✓ asks for the open Application's file, whatever Application the message names
  ✓ asks the same route for a link written while uploads were public
  ✓ says when an image is not available
  ✓ downloads any other file only when asked, under its original name
  ✓ says when any other file is not available
  ✓ without chat.viewAttachment shows only the name of foto.png
  ✓ without chat.viewAttachment shows only the name of Mi CV.pdf
  Tests  8 passed (8)
  ```

### Every endpoint carries its own Accion

- Test: `endpoint-permissions.audit.spec.ts` — `pnpm --filter api exec vitest run -c vitest.config.ts src/common/guards/endpoint-permissions.audit.spec.ts --reporter=verbose` — passed
- Returned:

  ```
  ✓ finds the public handlers, and only they carry no code
  ✓ gives every other handler a code
  ✓ guards every other handler with JwtAuthGuard and then PermissionsGuard
  ✓ maps every handler's code to an Accion of the catalog
  ✓ uses no code on two handlers
  ✓ serves every Accion of the catalog from exactly one handler: 36 codes, 36 handlers
  ```

### Backup format, batches and safe failure messages

- Test: `backup-tables.spec.ts`, `describe-failure.spec.ts` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/backup --reporter=verbose` — passed
- Returned:

  ```
  ✓ BACKUP_TABLES > lists every table of the schema once
  ✓ BACKUP_TABLES > places every table after the ones it references
  ✓ reviveRows > gives back the dates, binary columns and nulls that serializeRows wrote
  ✓ reviveRows > reads the files written before binary columns were base64
  ✓ parentsFirst > puts every parent before its children, over several levels, and keeps every row
  ✓ inBatches > keeps every row in order
  ✓ inBatches > never exceeds the parameters PostgreSQL accepts in one statement
  ✓ inBatches > returns no batch for no rows
  ✓ describeFailure > names the PostgreSQL code, table and column, and never a row value
  ✓ describeFailure > names the code of a disk error, without its path
  ✓ describeFailure > answers unknown when nothing in the error is safe to log
  ```

### A stranger's upload is refused before anything is written

- Test: `send-message.use-case.spec.ts`, `get-attachment.use-case.spec.ts` — `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/chat --reporter=verbose` — passed
- Returned:

  ```
  ✓ SendMessageUseCase > stores the attachment and links it under the caption
  ✓ SendMessageUseCase > stores nothing for someone who is not a party
  ✓ SendMessageUseCase > deletes the stored file when the message is refused
  ✓ SendMessageUseCase > deletes the stored file and rethrows when the message fails
  ✓ GetAttachmentUseCase > gives a party the bytes and the type of the file
  ✓ GetAttachmentUseCase > never reads a name the storage did not write
  ✓ GetAttachmentUseCase > never reads a file for someone who is not a party
  ✓ GetAttachmentUseCase > returns null for a missing file
  ```

### Restore, and the access condition of the chat, over real SQL

- Test: `drizzle-backup.service.int.spec.ts`, `drizzle-chat.repository.int.spec.ts` — `vitest run -c vitest.integration.config.ts src/modules/backup src/modules/chat --reporter=verbose` — passed
- Returned:

  ```
  ✓ DrizzleBackupService > restores every row, the CV bytes and the uploaded files
  ERROR [DrizzleBackupService] Falló la restauración de 'jobbranch-backup-….json': code=ENOTDIR
  ✓ DrizzleBackupService > changes no table when the uploaded files cannot be written
  ✓ DrizzleChatRepository > counts the Postulante and the Responsible Recruiter as the parties, and nobody else
  ✓ DrizzleChatRepository > leaves only the Postulante when the Application has no Responsible Recruiter
  ✓ DrizzleChatRepository > neither lists nor sends for a stranger
  ✓ DrizzleChatRepository > lists to one party what the other sent
  ```

### Backup endpoints over HTTP

- Test: `test/backup.e2e-spec.ts` — `vitest run -c vitest.e2e.config.ts test/backup.e2e-spec.ts --reporter=verbose` — passed
- Returned:

  ```
  ✓ refuses a postulante on the four routes                                      (403)
  ✓ refuses a recruiter on the four routes                                       (403)
  ✓ refuses a request without a token                                            (401)
  ✓ lets the Administrador create, list and verify a backup                      (201, 200)
  ✓ restores a backup: later Usuarios are gone and the Administrador stays signed in (201)
  ✓ answers 400 with the reason for a file that does not exist
  ERROR [DrizzleBackupService] Falló la restauración de 'jobbranch-backup-….json': code=23502 table=usuarios column=email
  ✓ answers a failed restore without any row value, and changes nothing          (500)
  ```

### Chat endpoints over HTTP

- Test: `test/chat.e2e-spec.ts` — `vitest run -c vitest.e2e.config.ts test/chat.e2e-spec.ts --reporter=verbose` — passed
- Returned:

  ```
  ✓ serves an attachment to both parties, whoever sent it                        (200, image/png, same bytes)
  ✓ hides the chat from another Postulante and stores nothing of theirs          (404)
  ✓ refuses the Administrador, and anyone without a token                        (403, 401)
  ✓ no longer serves the uploads folder                                          (404)
  ✓ answers 404 for a path outside the folder and for a file of another Application
  ✓ refuses a type that is not allowed                                           (400)
  ✓ accepts exactly 10 MB and refuses one byte more                              (201, 413)
  ```

### Accounts created before this change receive `chat.viewAttachment`

- Test: `test/security-matrix.e2e-spec.ts` — `vitest run -c vitest.e2e.config.ts test/security-matrix.e2e-spec.ts --reporter=verbose` — passed
- Returned:

  ```
  ✓ gives a postulante created before chat.viewAttachment existed that Accion at their next login
  ✓ gives a recruiter created before chat.viewAttachment existed that Accion at their next login
  ```

## Database

Not applicable — no table, column or migration changes; only a comment in `sesiones.schema.ts`.
