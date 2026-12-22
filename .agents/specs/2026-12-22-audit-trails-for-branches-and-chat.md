# Spec: Audit Trails for Branches and Chat

> Status: **settled**
> Created: 2026-12-22
> Grilled: 2026-12-22 - 1 round, 6 decisions
> Suggested next: /planning

## Goal

Add durable, queryable audit trails for application-branch mutations and chat activity while preserving the current Hito timeline and existing chat data model.

## Settled Decisions

| # | Decision | Chosen | Rationale |
|---|----------|--------|-----------|
| 1 | Branch audit scope | Record creation, state and content changes, cloning, archiving, reassignment, reactivation, Hito changes, and Feedback changes. | The existing Hito table covers part of the branch lifecycle, but it is not a complete before-and-after audit trail. |
| 2 | Branch audit storage | Add a separate PostgreSQL audit table that stores typed events with actor, target, action, timestamps, and role-aware before/after snapshots that exclude private or encrypted fields. | It preserves Hitos unchanged and makes branch changes independently queryable without disclosing data prohibited by invariant 25 or duplicating plaintext encrypted text. |
| 3 | Chat audit scope | Record send and read activity plus future chat mutations. | The audit must cover chat behavior as a whole, including the existing `leidoAt` read transition. |
| 4 | Chat audit storage | Add separate PostgreSQL audit entries containing action, actor, conversation, message reference, recipient when applicable, and timestamp; do not copy message text. | It avoids duplicating private chat content while retaining who performed each action and on which message. |
| 5 | Historical coverage | Audit only changes committed after deployment of the feature. | The system cannot reconstruct all past operations reliably; existing Hitos remain the historical branch timeline. |
| 6 | Retention | Keep audit records indefinitely. | No retention period was selected and audit integrity is not allowed to disappear silently. |
| 7 | Audit access | Administrators and the two parties of a branch may read records for that branch. | Administrators manage both branch kinds, while regular users retain party-scoped access. |
| 8 | Transactionality | Branch and chat audit writes are committed in the same database transaction as the audited operation. | Audit data must not appear without the corresponding operation, or vice versa. |
| 9 | Backups | Include all audit tables in the existing backup, restore, and backup-table coverage checks. | Audit records are part of the database snapshot and must survive restore consistently. |
| 10 | API exposure | Add read-only audit endpoints with authorization based on the permission matrix and branch-party ownership. | Audit access must follow the project's existing security architecture. |
| 11 | PDF deliverables | Produce one Spanish technical PDF and one Spanish user-facing PDF under `docs/`. | The deliverables document implementation and operating behavior for both technical and nontechnical readers. |

## Explicitly Out of Scope

- Reconstructing historical branch or chat audit records before deployment.
- Automatic deletion or archival of audit records.
- Auditing database administration, backup, restore, seed, or direct SQL operations.
- Encrypting or copying chat message text into the audit table.
- Changing the privacy rules of existing Hitos or chat messages.
- Exporting audit records to an external SIEM or audit-management service.

## Glossary Changes

- None. Existing terms remain Application, Hito, Message, Usuario, and Administrator. The implementation may introduce generic audit entity names only if they are not canonical product terminology.

## ADRs Raised

- None. The separate audit-table decision may qualify for an ADR, but it remains for the implementation plan review to decide whether the trade-off is durable enough.

## Residual Unknowns

- The exact API response field names and route names will follow the project's existing Zod and controller conventions during planning.
- The PDF formatting tool and final page layout will be selected according to tools already available in the workspace.
