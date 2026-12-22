# Evidence — publications and notifications

> Captured: 2026-12-22
> Expected evidence: announced in `.agents/plans/2026-12-21-publications-and-notifications.md`

## UI

The plan announced none, because the recipe captures against the shared development database. These
were taken against a throwaway database in the test container, migrated and seeded for the purpose
and dropped afterwards. They are 1158×868, the size of the browser pane, not 1280×800.

### 01-my-publications.png

- URL: `/publicaciones`, as the seeded Recruiter
- Shows: the totals, the state filters and one vacancy per state, each with only the actions its state allows
- Covers: RF_Core_26

![My publications, one vacancy per state](01-my-publications.png)

### 02-live-notifications.png

- URL: `/notificaciones`, as the seeded Postulante
- Shows: two notifications of matching vacancies; the upper one appeared, and the badge went from 1 to 2, without reloading the page
- Covers: RF_Core_27, RF_Core_28, RF_Core_29

![The notification center after a live update](02-live-notifications.png)

## Backend

### Vacancy life cycle and subscription rules

- Command: `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/publicaciones --reporter=verbose` — passed
- Returned:

  ```
  ✓ Vacante > still admits applications on its expiry date 9ms
  ✓ Vacante > admits no application while Pausada 1ms
  ✓ Vacante > keeps the first publication date when renewed 4ms
  Tests  73 passed (73)
  ```

### Preferences, duplicates and email retries

- Command: `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/notificaciones --reporter=verbose` — passed
- Returned:

  ```
  ✓ NotificarNuevaVacanteUseCase > notifies each Postulante once and counts every alert that matched 80ms
  ✓ EmitirNotificacionUseCase > does not dispatch the same event twice 4ms
  ✓ aplicarCambios > refuses to turn a mandatory tipo off, but lets its email change 8ms
  Tests  74 passed (74)
  ```

### One Accion per protected endpoint

- Command: `pnpm --filter api exec vitest run -c vitest.config.ts src/common/guards/endpoint-permissions.audit.spec.ts --reporter=verbose` — passed
- Returned:

  ```
  ✓ endpoint permissions audit (invariant 10) > uses no code on two handlers 2ms
  ✓ endpoint permissions audit (invariant 10) > serves every Accion of the catalog from exactly one handler: 62 codes, 62 handlers 3ms
  Tests  6 passed (6)
  ```

### Applying and daily reminders

- Command: `pnpm --filter api exec vitest run -c vitest.config.ts src/modules/branches src/modules/followup --reporter=verbose` — passed
- Returned:

  ```
  ✓ validarPostulacion > accepts a published vacancy with the Postulante's own CV 18ms
  ✓ validarPostulacion > rejects a second application, naming the first 81ms
  ✓ GenerarRecordatoriosDiariosUseCase > creates and announces the reminder of a branch without activity for a week 50ms
  Tests  51 passed (51)
  ```

### Email copy

- Call: publishing a matching vacancy with email turned on for `NUEVA_VACANTE`, received by a local SMTP sink
- Returned:

  ```
  Subject: Nueva vacante: React en vivo
  Globant · Senior · Remoto · React, TypeScript
  Ver en JobBranch: http://localhost:3000/notificaciones
  ```

## Database

```mermaid
erDiagram
  usuarios ||--o{ vacantes : publishes
  empresas |o--o{ vacantes : offers
  usuarios ||--o{ suscripciones : saves
  suscripciones ||--o{ suscripcion_coincidencias : matched
  vacantes ||--o{ suscripcion_coincidencias : matched
  usuarios ||--o{ notificaciones : receives
  usuarios ||--o{ preferencias_notificacion : configures
  usuarios |o--o{ hitos : writes
  vacantes {
    uuid empresa_id "changed"
    uuid recruiter_usuario_id "added"
    text estado "added"
    text modalidad "added"
    text seniority "added"
    timestamptz fecha_publicacion "added"
    date fecha_vencimiento "added"
    timestamptz fecha_cierre "added"
    timestamptz suscriptores_notificados_en "added"
  }
  hitos {
    uuid autor_id "added"
  }
  suscripciones {
    uuid id "added"
    uuid usuario_id "added"
    text_array tecnologias "added"
    text modalidad "added"
    text seniority "added"
    text estado "added"
    timestamptz fecha_creacion "added"
  }
  suscripcion_coincidencias {
    uuid suscripcion_id "added"
    uuid vacante_id "added"
  }
  notificaciones {
    uuid id "added"
    uuid usuario_id "added"
    text tipo "added"
    text titulo "added"
    text mensaje "added"
    timestamptz fecha_emision "added"
    timestamptz fecha_lectura "added"
    text estado "added"
    text tipo_origen "added"
    uuid id_origen "added"
    text clave_evento "added"
    text estado_email "added"
    integer intentos_email "added"
    timestamptz proximo_envio_email "added"
  }
  preferencias_notificacion {
    uuid id "added"
    uuid usuario_id "added"
    text tipo "added"
    boolean habilitada "added"
    boolean recibir_email "added"
    boolean obligatoria "added"
  }
```

- `vacantes.empresa_id` became nullable; checks `vacantes_publicada_check` and `vacantes_empresa_check`.
- Unique: `notificaciones (usuario_id, tipo, clave_evento)`, `preferencias_notificacion (usuario_id, tipo)`.
- Indexes: two on `vacantes`, one on `suscripciones`, two on `notificaciones`.
- Data: migration `0009` grants the new groups and default preferences to existing accounts.

Tables 16→20 · columns 104→142 · indexes 0→5
