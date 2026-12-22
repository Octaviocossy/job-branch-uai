# Evidence: Audit Trails for Branches and Chat

## UI

Not applicable. The change adds read-only API endpoints and documentation PDFs; no UI screen was requested.

## Backend

- `pnpm --filter api test`: 115 test files passed, 1036 tests passed.
- Targeted permission and audit suite: 5 test files passed, 44 tests passed.
- `pnpm --filter api check-types`: passed.
- `pnpm lint`: passed with existing web warnings and no API lint failures.
- PDF generation: both PDFs were generated successfully with Chrome headless.

## Database

Not captured against `postgres-test`: port `5433` is already allocated by the unrelated `alkilo_postgres` container. The test database and migration were not started or mutated.

```mermaid
erDiagram
  applications ||--o{ branch_audit : "branch_id"
  applications ||--o{ chat_audit : "branch_id"
  usuarios ||--o{ branch_audit : "actor_user_id"
  usuarios ||--o{ chat_audit : "actor or recipient"
  conversaciones ||--o{ chat_audit : "conversation_id"
  mensajes ||--o{ chat_audit : "message_id"

  branch_audit {
    uuid id PK
    uuid branch_id
    uuid actor_user_id
    text action
    timestamp occurred_at
    jsonb before_snapshot
    jsonb after_snapshot
    uuid hito_id
    uuid correlation_id
  }

  chat_audit {
    uuid id PK
    uuid branch_id
    uuid conversation_id
    uuid message_id
    uuid actor_user_id
    uuid recipient_user_id
    text action
    timestamp occurred_at
    integer message_count
  }
```

Before: 27 application schema tables.

After: 29 application schema tables.

The audit tables have no chat message text column. Branch snapshots use only the public operational field allowlist.
