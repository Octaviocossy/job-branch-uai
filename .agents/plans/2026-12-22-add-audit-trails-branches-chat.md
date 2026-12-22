# Plan: Add Audit Trails for Branches and Chat

> Status: **completed**
> Created: 2026-12-22
> Updated: 2026-12-22
> Spec: `.agents/specs/2026-12-22-audit-trails-for-branches-and-chat.md`

## Goal

Persist immutable audit records for application-branch mutations and chat send/read activity, expose authorized read endpoints, include the records in backups, and deliver technical and user-facing PDFs in Spanish.

## Context

- Branch history is currently distributed across `applications` and `hitos`; Hitos do not retain complete before-and-after snapshots for every mutation.
- Chat sends and read transitions are currently stored in `mensajes`, while `conversaciones.updatedAt` is not updated and no dedicated chat-audit metadata exists.
- The settled design requires separate audit tables, full branch snapshots, chat metadata only (not copied message text), new records only after deployment, indefinite retention, and access by Administradores and the parties of a branch.
- The existing security architecture requires every protected endpoint to have an `Accion` and use `JwtAuthGuard` plus `PermissionsGuard`.
- Backups enumerate every Drizzle table explicitly, so both new tables must be added to the backup list and restore logic.

## Affected Files

| Action | File Path | Purpose |
|--------|-----------|---------|
| CREATE | `apps/api/src/database/schema/branch-audit.schema.ts` | Drizzle table for complete branch mutation audit snapshots |
| CREATE | `apps/api/src/database/schema/chat-audit.schema.ts` | Drizzle table for chat send/read audit metadata |
| MODIFY | `apps/api/src/database/schema/index.ts` | Export both audit schemas |
| CREATE | `apps/api/drizzle/0025_branch_chat_audit.sql` | Initial migration for the audit tables, indexes and constraints |
| MODIFY | `apps/api/drizzle/meta/_journal.json` | Register migration 0025 |
| CREATE | `apps/api/drizzle/meta/0025_snapshot.json` | Drizzle snapshot for the migration |
| MODIFY | `apps/api/src/modules/backup/infrastructure/backup-tables.ts` | Include both tables in snapshot, restore and foreign-key ordering |
| MODIFY | `apps/api/src/modules/backup/infrastructure/drizzle-backup.service.ts` | Preserve both tables in typed snapshot payload creation and restore coverage |
| CREATE | `apps/api/src/modules/audit/domain/audit.repository.ts` | Repository port for immutable audit reads and writes |
| CREATE | `apps/api/src/modules/audit/infrastructure/drizzle-audit.repository.ts` | Drizzle implementation of branch/chat audit reads and writes |
| CREATE | `apps/api/src/modules/audit/application/use-cases/list-branch-audit.use-case.ts` | Authorized branch-audit listing use case |
| CREATE | `apps/api/src/modules/audit/application/use-cases/list-chat-audit.use-case.ts` | Authorized chat-audit listing use case |
| CREATE | `apps/api/src/modules/audit/presentation/audit.controller.ts` | Read-only audit API endpoints |
| CREATE | `apps/api/src/modules/audit/audit.module.ts` | Wire audit providers and controller |
| MODIFY | `apps/api/src/app.module.ts` | Register `AuditModule` |
| MODIFY | `apps/api/src/modules/branches/branches.module.ts` | Export `BRANCH_REPOSITORY` for audit use-case authorization |
| MODIFY | `apps/api/src/modules/security/domain/catalogo-matriz.ts` | Add `audit.viewBranch` and `audit.viewChat` plus a permanent form/group |
| MODIFY | `apps/api/src/modules/security/application/factories/matriz-permisos.factory.ts` | Give Postulante, Recruiter and Administrador the audit action as specified |
| MODIFY | `apps/api/src/modules/branches/infrastructure/drizzle-branch.repository.ts` | Insert branch audit rows in the same transaction as mutations |
| MODIFY | `apps/api/src/modules/branches/domain/branch.repository.ts` | Add audit row types or transaction helper signatures only if required |
| MODIFY | `apps/api/src/modules/chat/infrastructure/drizzle-chat.repository.ts` | Insert chat audit rows for send and read operations in the same transactions |
| MODIFY | `apps/api/src/modules/chat/domain/chat.repository.ts` | Extend the repository contract only if required for chat audit inserts |
| MODIFY | `apps/api/src/modules/evaluaciones/infrastructure/drizzle-evaluaciones.repository.ts` | Instrument evaluation Hitos and branch status/archive mutations transactionally |
| MODIFY | `apps/api/src/modules/evaluaciones/infrastructure/evaluaciones.int.spec.ts` | Verify evaluation mutations produce audit rows and roll back atomically |
| MODIFY | `apps/api/test/setup/db.ts` | Include audit tables in test truncation and isolation |
| CREATE | `packages/models/src/schemas/audit.schema.ts` | Shared Zod response schemas and inferred types for audit records |
| MODIFY | `packages/models/src/index.ts` | Export the audit schema |
| MODIFY | `apps/api/src/modules/security/domain/catalogo-matriz.spec.ts` | Extend action-count and catalog checks for `audit.viewBranch` and `audit.viewChat` |
| MODIFY | `apps/api/src/modules/security/application/factories/matriz-permisos.factory.spec.ts` | Verify both branch parties and the Administrador receive both audit actions according to their role |
| CREATE | `packages/models/src/schemas/audit.schema.test.ts` | Verify audit response schema parsing |
| CREATE | `apps/api/src/modules/audit/infrastructure/drizzle-audit.repository.int.spec.ts` | Verify immutable audit reads and party/Administrador access rules |
| CREATE | `apps/api/src/modules/audit/application/use-cases/list-branch-audit.use-case.spec.ts` | Unit-test branch-audit authorization |
| CREATE | `apps/api/src/modules/audit/application/use-cases/list-chat-audit.use-case.spec.ts` | Unit-test chat-audit authorization |
| CREATE | `apps/api/test/audit.e2e-spec.ts` | Verify HTTP authorization and audit endpoint responses |
| MODIFY | `apps/api/src/modules/branches/infrastructure/drizzle-branch.repository.int.spec.ts` | Verify branch mutations create audit rows in the same transaction |
| MODIFY | `apps/api/src/modules/chat/infrastructure/drizzle-chat.repository.int.spec.ts` | Verify send/read operations create chat audit rows |
| MODIFY | `apps/api/src/modules/backup/infrastructure/backup-tables.spec.ts` | Verify both audit tables participate in ordering and backup coverage |
| CREATE | `docs/auditoria-ramas-y-chat.md` | Spanish technical source for the technical PDF |
| CREATE | `docs/auditoria-ramas-y-chat-usuario.md` | Spanish user-facing source for the user PDF |
| CREATE | `docs/auditoria-ramas-y-chat-tecnica.pdf` | Generated Spanish technical PDF |
| CREATE | `docs/auditoria-ramas-y-chat-usuario.pdf` | Generated Spanish user-facing PDF |
| CREATE | `docs/scripts/generate-audit-pdfs.mjs` | Generate both PDFs from the Markdown sources |
| MODIFY | `docs/README.md` | Link both PDF deliverables |

## Step-by-Step Implementation

1. **Create branch audit schema**
   - File: `apps/api/src/database/schema/branch-audit.schema.ts`
   - Action: CREATE
   - Details:
     - Define `branch_audit` with fields: `id`, `branchId`, `actorUserId` nullable, `action`, `occurredAt`, `beforeSnapshot` JSONB nullable, `afterSnapshot` JSONB nullable, `hitoId` nullable, `correlationId` nullable.
     - Use UUID primary key and default random UUID.
     - Store `branchId`, `actorUserId`, and `hitoId` as UUID references without Drizzle foreign-key constraints. This lets audit history survive seed resets and source-row deletion rather than failing or cascading.
     - Store snapshots as JSONB; require `branchId`, `action`, and `occurredAt`.
     - Store role-aware snapshots only: omit Postulante `notes` and `salary` from Recruiter/Administrador snapshots, omit private Hito observations that invariant 25 forbids, and never copy plaintext CV/Feedback/Correccion free text.
     - Apply ADR-0102: do not copy encrypted CV or Feedback text into snapshots. Keep only non-sensitive identifiers, status values and timestamps.
     - Export typed insert and select models through Drizzle.
   - Why: A separate immutable branch record can describe complete mutations without changing Hitos.

2. **Create chat audit schema**
   - File: `apps/api/src/database/schema/chat-audit.schema.ts`
   - Action: CREATE
   - Details:
     - Define `chat_audit` with fields: `id`, `branchId`, `conversationId` nullable, `messageId` nullable, `actorUserId` nullable, `recipientUserId` nullable, `action`, `occurredAt`, `messageCount` nullable.
     - Do not add a message-text or snapshot field.
     - Use UUID primary keys and store branch, conversation, message, actor and recipient IDs without foreign-key constraints so seed/reset or source deletion cannot erase or cascade audit metadata.
     - Make action a text field; expected values are at least `MESSAGE_SENT` and `MESSAGES_MARKED_READ`.
   - Why: Chat audit data identifies activity and references existing private message records without duplicating content.

3. **Export schemas and generate migration**
   - Files: `apps/api/src/database/schema/index.ts`, `apps/api/drizzle/0025_branch_chat_audit.sql`
   - Action: MODIFY/CREATE
   - Details:
     - Export both new schemas from `index.ts`.
     - Run `pnpm --filter api db:generate` only after the schema definitions compile.
     - Name the migration `0025_branch_chat_audit.sql`; migrations currently end at `0024_resultados_tecnologia.sql`.
     - Add indexes for `branchId` and `occurredAt`, and for chat `branchId`, `conversationId`, `messageId`, and `occurredAt`.
     - Add no application update/delete method for audit rows. Migration/restore may delete or recreate rows through `DrizzleBackupService` and the existing transaction; no API or repository route may mutate an existing audit row.
   - Why: The migration must be discoverable and support branch/history queries.

4. **Implement the audit repository port and Drizzle adapter**
   - Files: `apps/api/src/modules/audit/domain/audit.repository.ts`, `apps/api/src/modules/audit/infrastructure/drizzle-audit.repository.ts`
   - Action: CREATE
   - Details:
     - Export `AUDIT_REPOSITORY` and an `AuditRepository` interface.
     - Implement infrastructure-agnostic read methods only: `listBranchAudit(branchId, viewerId)` and `listChatAudit(branchId, viewerId)`.
     - Audit writes stay in the owning branch, chat, or evaluation Drizzle transaction. Pass no Drizzle transaction or SQL type through a domain port.
     - Require party or Administrator authorization in the use case, but keep broad Administrator listing as a repository capability only.
     - Return rows newest-first.
   - Why: It isolates SQL and gives use cases a testable persistence contract.

5. **Create immutable audit use cases and controller**
   - Files: `apps/api/src/modules/audit/application/use-cases/*.ts`, `apps/api/src/modules/audit/presentation/audit.controller.ts`, `apps/api/src/modules/audit/audit.module.ts`
   - Action: CREATE
   - Details:
     - Add `GET /branches/:id/audit` and `GET /branches/:id/chat-audit`.
     - Protect the branch route with `@RequiereAccion("audit.viewBranch")` and the chat route with `@RequiereAccion("audit.viewChat")`; both also use `JwtAuthGuard` and `PermissionsGuard`.
     - Inject `AppLogger` into both use cases, set the context to the use-case class name, and log only IDs and counts, never private snapshots or chat text.
     - Validate the branch ID with `ParseUUIDPipe`.
     - Each use case calls the repository and rejects users who are neither the branch parties nor an Administrator.
     - Resolve branch-party membership with `BranchRepository.findById(branchId, viewerId)`, which already returns `null` to non-participants.
     - Resolve Administrator status through `ListaUsuarios.buscarPorId(viewerId)` and the existing `Usuario.obtenerRol()` domain method; do not compare ad hoc email or role strings.
     - Return shared Zod-inferred DTO types, not Drizzle row types.
     - Register `AuditModule` in `AppModule`.
     - Modify `BranchesModule` to export `BRANCH_REPOSITORY` or expose a dedicated branch-party authorization port. Do not import `DrizzleBranchRepository` directly from `AuditModule`.
   - Why: It exposes auditable data only to authorized viewers.

6. **Add audit permission metadata**
   - File: `apps/api/src/modules/security/domain/catalogo-matriz.ts`
   - Action: MODIFY
   - Details:
     - Add a stable UUID form for audit viewing and permanent `audit.viewBranch` and `audit.viewChat` actions.
     - Place it under the existing Administrator/Ramas or Pipeline form according to the current matrix pattern.
     - Give both branch parties the action under `GRUPOS.PIPELINE_AUDITORIA`, a dedicated descendant of `GRUPOS.PIPELINE`, so the Postulante and Recruiter roots inherit it.
     - Give the Administrador the action by adding `GRUPOS.PIPELINE_AUDITORIA` as a dedicated default root in `AdministradorMatrizFactory`, while keeping `GRUPOS.ADMIN_RAMAS` for its normal administration roots.
     - Update `matriz-permisos.factory.spec.ts` and `catalogo-matriz.spec.ts` to assert exact role grants and preserve the expected action counts.
     - Because both branch parties need read access, the use-case ownership guard supplements rather than replaces the matrix action.
   - Why: Every protected route must declare an action and role-factory defaults must remain consistent.

7. **Instrument branch mutations transactionally**
   - File: `apps/api/src/modules/branches/infrastructure/drizzle-branch.repository.ts`
   - Action: MODIFY
   - Details:
     - Wrap each branch mutation plus audit insertion in the existing database transaction.
     - Capture `beforeSnapshot` immediately before the mutation and `afterSnapshot` from the returned row/Hito/application.
     - Instrument external creation, published creation, candidate addition, cloning, archiving, Hito insertion, Feedback insertion, reassignment, reactivation, and any direct application fields changed by these operations.
     - Create the snapshot from one immutable public allowlist: branch ID, status, archived flag, vacancy kind/ID, CV version ID, responsible recruiter ID, applied/updated dates, tech stack, location, and source. Never store Postulante `notes`, `salary`, private Hito observations, Feedback text, CV cover letter, CV file, Correccion text or any encrypted field.
     - Insert audit rows through a private transaction helper or a direct Drizzle insert; no audit write may occur after the transaction commits.
     - Never replace existing Hito behavior or Hito privacy rules.
   - Why: Audit and mutation must commit atomically.

8. **Instrument chat send and read operations transactionally**
   - File: `apps/api/src/modules/chat/infrastructure/drizzle-chat.repository.ts`
   - Action: MODIFY
   - Details:
     - Insert `MESSAGE_SENT` after the message insert succeeds and within the same transaction.
     - Insert one `MESSAGES_MARKED_READ` audit row for each read batch, not one row per message, and include the conversation, branch, actor and recipient IDs.
     - Enclose the existing list-read update and the audit insert in one transaction.
     - Identify the actual updated message IDs or count and include `messageCount` in the transaction-local input; do not add the message text.
     - Return or expose the existing message object unchanged.
     - Do not copy `contenido` into any audit field.
     - Future chat mutations must route through this repository and the same audit helper.
   - Why: Send is already transactional; read marks are a second mutation that must also be attributable.

9. **Add shared Zod audit contracts**
   - Files: `packages/models/src/schemas/audit.schema.ts`, `packages/models/src/index.ts`
   - Action: CREATE/MODIFY
   - Details:
     - Define discriminated audit action schemas for branch and chat records.
     - Export `BranchAuditRecord`, `ChatAuditRecord`, `BranchAuditListResponse`, and `ChatAuditListResponse`.
     - Keep private fields and chat text absent from response shapes.
   - Why: API and web contracts share types without re-declaring domain shapes.

10. **Include audit tables in backups and restore coverage**
    - Files: `apps/api/src/modules/backup/infrastructure/backup-tables.ts`, `apps/api/src/modules/backup/infrastructure/drizzle-backup.service.ts`
    - Action: MODIFY
    - Details:
      - Append each audit table after all foreign-key parents in `BACKUP_TABLES`.
      - Delete in reverse restore order and insert in forward order.
      - Add JSON/Date serialization handling for audit JSONB and timestamps if required.
      - Ensure the existing backup table enumeration test passes for every schema table.
    - Why: Audit data must be part of recovery rather than omitted by a later backup implementation.

11. **Instrument evaluation-driven branch and Hito mutations**
    - File: `apps/api/src/modules/evaluaciones/infrastructure/drizzle-evaluaciones.repository.ts`
    - Action: MODIFY
    - Details:
      - Insert branch audit rows in the same transaction that inserts evaluation Hitos or updates `applications.status`, `archived`, or `lastUpdated`.
      - Use the public snapshot allowlist and never copy evaluation answers, scores, rubric text or private observations into JSONB.
      - Update `evaluaciones.int.spec.ts` for success and rollback cases.
    - Why: Evaluation use cases are also branch mutators and must not bypass the audit trail.

12. **Add tests**
    - Files: all unit, integration, and E2E audit test files plus branch/chat repository specs listed above
    - Action: CREATE/MODIFY
    - Details:
      - Unit-test both audit use cases for Administrator, party, stranger, and missing-branch cases.
      - Integration-test snapshots and chat metadata against real Postgres.
      - Integration-test rollback so an intentionally failed mutation leaves no audit row.
      - E2E-test route guards and permission/action audit behavior.
      - Update the branch/chat specs to assert real audit rows.
       - Update `test/setup/db.ts` to isolate or clear audit tables between integration/E2E tests.
    - Why: Authorization, append-only application behavior, transactionality, and actual SQL behavior are the critical risks.

13. **Generate both Spanish PDFs**
    - Files: `docs/auditoria-ramas-y-chat.md`, `docs/auditoria-ramas-y-chat-usuario.md`, `docs/auditoria-ramas-y-chat-tecnica.pdf`, `docs/auditoria-ramas-y-chat-usuario.pdf`, `docs/scripts/generate-audit-pdfs.mjs`
    - Action: CREATE
    - Details:
      - Write one technical document covering architecture, tables, endpoints, permissions, transactions, backups, migration, and operations.
      - Write one user document in Spanish covering what is recorded, who can read it, privacy, and retention.
      - Use one self-contained Node script with Chrome/Chromium headless printing if available, or fail clearly with the missing browser rather than producing a fake PDF.
      - Include generation metadata and PDF links in `docs/README.md`.
    - Why: The requested outputs must be actual PDF artifacts and remain reproducible.

14. **Run validation**
    - Action: MODIFY/VERIFY
    - Details:
      - Run `pnpm format:check`.
      - Run `pnpm lint`.
      - Run `pnpm check-types`.
      - Run `pnpm test`.
      - For DB behavior, run `pnpm --filter api db:test:up`, `pnpm --filter api db:test:migrate`, `pnpm --filter api test:int`, and `pnpm --filter api test:e2e`; tear the test database down afterward.
      - Verify no message text appears in `chat_audit`.
      - Verify snapshot and audit timestamps in a local test database only.
    - Why: Unit, SQL, HTTP, type, and formatting behavior need separate verification.

## Architecture Decisions

- Keep Hitos and audit snapshots separate: Hitos remain the domain timeline, while audit tables are immutable operational history.
- Place audit writes in the repository transactions that already own branch/chat mutations rather than in middleware or an asynchronous listener.
- Use JSONB for branch before/after snapshots because complete application state is naturally structured and queryable.
- Store chat references and metadata only; private message content remains in `mensajes` and attachments remain in the existing storage/HTTP rules.
- Use use-case ownership checks plus the permission matrix, as invariant 15 requires.
- Do not add a web audit screen unless a settled design decision explicitly requests one; this plan only adds API read endpoints and PDFs.

## Validation Criteria

- [ ] A migration creates both audit tables with the required indexes and UUID reference columns without cross-table cascade/foreign-key constraints.
- [ ] Branch create/update/archive/clone/reassign/reactivate/Hito/Feedback operations add exactly one appropriate audit row in the same transaction.
- [ ] A failed branch or chat mutation leaves no audit row.
- [ ] Chat send adds audit metadata without copying message text.
- [ ] Chat read marks add audit metadata and existing message reads remain unchanged.
- [ ] Administrators can list audit records; branch parties can list only their branch records; strangers receive not-found or forbidden behavior.
- [ ] The permission audit test recognizes `audit.viewBranch` and `audit.viewChat`.
- [ ] Both audit tables are included in backup and restore.
- [ ] `pnpm format:check`, `pnpm lint`, `pnpm check-types`, and `pnpm test` pass.
- [ ] Adapter integration and E2E database tiers pass when `postgres-test` is running.
- [ ] Both PDFs exist in `docs/` and open successfully.

### Expected evidence

- **UI:** `None` — the plan adds read-only API endpoints and documentation; no UI screen is requested.
- **Backend:** `pnpm --filter api test` reports both audit use-case specs; expected: Administrator and both parties receive records, strangers receive no records, and failed writes return `null`/roll back.
- **Backend:** `pnpm --filter api test:int` reports branch/chat/backup repository specs; expected: one branch row per mutation, `MESSAGE_SENT` and `MESSAGES_MARKED_READ` rows, and no audit row after a rollback.
- **Backend:** a local backup/create-restore test reports both audit table counts and the read-batch `messageCount` in the restored snapshot.
- **Database:** a Mermaid `erDiagram` and a before→after totals line record the two new tables, their indexes/constraints, and no plaintext chat-content column. The delta includes `applications ||--o{ branch_audit`, `applications ||--o{ chat_audit`, `usuarios ||--o{ chat_audit`, `mensajes ||--o{ chat_audit`, and the read-batch `messageCount` field.

## Open Questions

- `postgres-test` could not start because port `5433` is allocated to the unrelated `alkilo_postgres` container. Integration and E2E database tiers remain for a later run against an isolated available port or after the external container is stopped.
