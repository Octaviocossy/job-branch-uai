# Auditoría del sistema JobBranch

Este documento especifica la auditoría de JobBranch y todos los artefactos que la componen. Responde a los tres puntos de la consigna: trazabilidad de un elemento crítico, auditoría de inicios y cierres de sesión, y reportes dentro del sistema.

| Punto de la consigna | Cómo se cumple | Dónde se ve |
|---|---|---|
| Trazabilidad | Tabla `branch_audit`: cada cambio de una rama, con sus valores originales y los nuevos | Pantalla **Auditoría**, reporte **Ramas** |
| Login y logout | Tabla `session_audit`: inicios, cierres e intentos fallidos | Pantalla **Auditoría**, reporte **Accesos** |
| Reportes | Los dos reportes, con filtros, paginado y exportación a Excel (CSV) | `/admin/auditoria`, solo para el Administrador |

El sistema registra además los envíos y lecturas del chat (`chat_audit`), sin copiar el texto de los mensajes. Esa parte se describe en `auditoria-ramas-y-chat.md`.

## 1. Elemento crítico auditado: la rama

La **rama** (`Application`, tabla `applications`) es la postulación de una persona a una vacante. Es el elemento central del producto: de ella dependen el tablero, los hitos, las evaluaciones y las métricas.

De cada cambio se guarda:

| La consigna pide | Dato registrado |
|---|---|
| Qué usuario realizó la acción | `actor_user_id`. Queda vacío cuando el cambio lo hizo el propio sistema; el reporte muestra "Sistema" |
| Fecha y hora | `occurred_at`, tomada del reloj del servidor de base de datos |
| Qué acción | `action`, uno de los diez valores de la tabla siguiente |
| Valores originales | `before_snapshot`: la rama completa antes del cambio. Vacío en un alta |
| Qué datos registró o modificó | `after_snapshot`: la rama completa después del cambio |

Cada registro guarda la rama entera, no solo el campo que cambió. Por eso se puede reconstruir su situación original y cada una de sus transformaciones leyendo los registros en orden.

| Acción | Cuándo se registra |
|---|---|
| `BRANCH_CREATED` | Un postulante crea una rama externa |
| `BRANCH_APPLIED` | Un postulante se postula a una vacante publicada |
| `CANDIDATE_ADDED` | Un recruiter agrega un candidato a su vacante |
| `BRANCH_CLONED` | Se clona una rama. El "antes" es la rama original y el "después", la nueva |
| `HITO_ADDED` | Se registra un hito, que puede cambiar el estado |
| `FEEDBACK_ADDED` | Se carga el feedback de una entrevista |
| `EVALUATION_HITO_ADDED` | Una evaluación técnica de la rama registra un hito, por ejemplo al asignarse o al vencer |
| `BRANCH_REASSIGNED` | Un Administrador cambia el recruiter responsable |
| `BRANCH_ARCHIVED` | Se archiva la rama |
| `BRANCH_REACTIVATED` | Un Administrador la reactiva |

**Eliminaciones.** JobBranch no permite eliminar una rama: la baja es lógica, se archiva. El archivado queda registrado con su autor, su fecha y los valores anteriores, y la rama se puede recuperar.

**Datos que no se copian.** Las notas y el salario del postulante, los datos de contacto del reclutador de una rama externa, las observaciones de los hitos y el texto del feedback no se copian, por privacidad. La auditoría registra que un feedback se cargó, quién lo hizo y cuándo, pero no su contenido.

**Alcance en el tiempo.** Se registra desde que se instaló esta función. En una rama anterior, el primer registro de un cambio conserva en `before_snapshot` cómo estaba al empezar a auditarse.

## 2. Inicios y cierres de sesión

| Acción | Cuándo se registra |
|---|---|
| `LOGIN` | Se inicia una sesión, al ingresar o al registrarse |
| `LOGOUT` | La persona cierra su sesión |
| `LOGIN_FAILED` | El email no existe o la contraseña es incorrecta |

De cada uno se guarda el usuario, el email, la fecha y hora y la sesión. En un intento fallido con un email sin cuenta, el usuario queda vacío y se conserva el email. **Nunca se guarda la contraseña.** Cerrar dos veces la misma sesión registra un solo `LOGOUT`.

Una sesión que vence sola no genera un `LOGOUT`, porque nadie la cerró. Su vencimiento está en `sesiones.fecha_expiracion`.

## 3. Reportes

El Administrador entra por el menú **Auditoría** (`/admin/auditoria`) y elige el reporte **Ramas** o **Accesos**.

- **Filtros:** desde, hasta, usuario (nombre o email) y acción.
- **Orden:** del más nuevo al más viejo, de a 50 por página.
- **Detalle:** en cada cambio de una rama, "Ver antes y después" compara todos los datos y resalta los que cambiaron.
- **Exportación:** "Exportar a Excel (CSV)" descarga todos los registros que cumplen los filtros, no solo la página visible.

## 4. Modelo de datos

```mermaid
erDiagram
  usuarios ||--o{ applications : "postulante"
  usuarios ||--o{ sesiones : "inicia"
  applications ||..o{ branch_audit : "branch_id"
  usuarios |o..o{ branch_audit : "actor_user_id"
  hitos |o..o{ branch_audit : "hito_id"
  usuarios |o..o{ session_audit : "usuario_id"
  sesiones |o..o{ session_audit : "sesion_id"
  branch_audit {
    uuid id PK
    uuid branch_id
    uuid actor_user_id
    text action
    timestamptz occurred_at
    jsonb before_snapshot
    jsonb after_snapshot
    uuid hito_id
    uuid correlation_id
  }
  session_audit {
    uuid id PK
    uuid usuario_id
    text email
    text action
    uuid sesion_id
    timestamptz occurred_at
  }
```

Las líneas punteadas son relaciones lógicas, sin clave foránea. Es a propósito: así ninguna eliminación en cascada puede borrar la historia. `branch_audit` tiene un índice por rama y fecha; `session_audit`, uno por fecha y otro por usuario y fecha.

| Migración | Qué hace |
|---|---|
| `0026_branch_chat_audit` | Crea `branch_audit` y `chat_audit` |
| `0027_otorgar_auditoria` | Da a los Administradores existentes el permiso de consultar la auditoría de una rama |
| `0028_session_audit` | Crea `session_audit` |
| `0029_otorgar_reportes_auditoria` | Da a los Administradores existentes el permiso de ver los reportes |

## 5. Diagramas de clases

### 5.1 Clases que leen la auditoría

```mermaid
classDiagram
  direction TB
  class AdminAuditController {
    +branches(user, query)
    +sessions(user, query)
  }
  class ReportBranchesAuditUseCase {
    +execute(query, viewerId) BranchAuditReport
  }
  class ReportSessionsAuditUseCase {
    +execute(query, viewerId) SessionAuditReport
  }
  class AuditRepository {
    <<interface>>
    +listBranchAudit(branchId)
    +listChatAudit(branchId)
    +reportBranches(query)
    +reportSessions(query)
  }
  class DrizzleAuditRepository
  AdminAuditController --> ReportBranchesAuditUseCase
  AdminAuditController --> ReportSessionsAuditUseCase
  ReportBranchesAuditUseCase --> AuditRepository
  ReportSessionsAuditUseCase --> AuditRepository
  AuditRepository <|.. DrizzleAuditRepository
```

### 5.2 Clases que escriben la auditoría

```mermaid
classDiagram
  direction TB
  class LoginUseCase {
    +execute(input) AuthResponse
  }
  class IniciarSesionUseCase {
    +execute(usuarioId, role) string
  }
  class CerrarSesionUseCase {
    +execute(sesionId)
  }
  class SesionRepository {
    <<interface>>
    +crear(nueva) Sesion
    +guardar(sesion)
    +registrarIntentoFallido(intento)
  }
  class DrizzleSesionRepository
  class DrizzleBranchRepository
  class DrizzleEvaluacionesRepository
  class branch_audit_trail {
    <<module>>
    +leerRamaAntes(tx, branchId)
    +registrarCambioDeRama(tx, cambio)
  }
  LoginUseCase --> IniciarSesionUseCase
  LoginUseCase --> SesionRepository
  IniciarSesionUseCase --> SesionRepository
  CerrarSesionUseCase --> SesionRepository
  SesionRepository <|.. DrizzleSesionRepository
  DrizzleBranchRepository ..> branch_audit_trail
  DrizzleEvaluacionesRepository ..> branch_audit_trail
```

## 6. Diagramas de secuencia

### 6.1 Cambio de una rama: reasignar el responsable

```mermaid
sequenceDiagram
  actor A as Administrador
  participant C as AdminBranchesController
  participant U as ReasignarRamaUseCase
  participant R as DrizzleBranchRepository
  participant T as branch-audit-trail
  participant DB as PostgreSQL
  A->>C: POST /admin/branches/:id/reassign
  C->>U: execute(id, administrador, datos)
  U->>R: reasignar(...)
  R->>DB: BEGIN
  R->>T: leerRamaAntes(id)
  T->>DB: SELECT applications FOR UPDATE
  R->>DB: UPDATE applications
  R->>DB: INSERT hitos
  R->>T: registrarCambioDeRama(before)
  T->>DB: SELECT applications (después)
  T->>DB: INSERT branch_audit (antes y después)
  R->>DB: COMMIT
  C-->>A: 201 rama reasignada
```

### 6.2 Inicio de sesión e intento fallido

```mermaid
sequenceDiagram
  actor P as Persona
  participant C as AuthController
  participant L as LoginUseCase
  participant I as IniciarSesionUseCase
  participant S as DrizzleSesionRepository
  participant DB as PostgreSQL
  P->>C: POST /auth/login
  C->>L: execute(email, contraseña)
  alt credenciales correctas
    L->>I: execute(usuario, rol)
    I->>S: crear(sesión)
    S->>DB: BEGIN
    S->>DB: INSERT sesiones
    S->>DB: INSERT session_audit (LOGIN)
    S->>DB: COMMIT
    C-->>P: 200 token
  else email o contraseña incorrectos
    L->>S: registrarIntentoFallido(email)
    S->>DB: INSERT session_audit (LOGIN_FAILED)
    C-->>P: 401
  end
```

### 6.3 Cierre de sesión

```mermaid
sequenceDiagram
  actor P as Persona
  participant C as AuthController
  participant U as CerrarSesionUseCase
  participant S as DrizzleSesionRepository
  participant DB as PostgreSQL
  P->>C: POST /auth/logout
  C->>U: execute(sesión)
  U->>S: guardar(sesión cerrada)
  S->>DB: BEGIN
  S->>DB: UPDATE sesiones (vence ahora)
  S->>DB: INSERT session_audit (LOGOUT)
  S->>DB: COMMIT
  C-->>P: 204
```

### 6.4 Consulta de un reporte

```mermaid
sequenceDiagram
  actor A as Administrador
  participant W as Pantalla Auditoría
  participant G as PermissionsGuard
  participant C as AdminAuditController
  participant U as ReportBranchesAuditUseCase
  participant R as DrizzleAuditRepository
  A->>W: filtra por fecha, usuario o acción
  W->>G: GET /admin/audit/branches
  G->>C: tiene auditReport.viewBranches
  C->>U: execute(filtros)
  U->>R: reportBranches(filtros)
  R-->>U: página y total
  U-->>W: registros con nombres
  W-->>A: tabla con antes y después
```

## 7. Triggers y procedimientos almacenados

**La auditoría no usa triggers ni procedimientos almacenados.** El registro lo escribe la aplicación, por estas razones:

- **El autor.** La API se conecta a la base siempre con el mismo usuario. Un trigger no sabría, por sí solo, qué persona hizo el cambio; el código sí.
- **La acción.** Un trigger ve un `UPDATE`. El código sabe si fue una reasignación, un archivado o un hito.
- **La misma garantía.** El cambio y su registro se escriben en una misma transacción: se guardan los dos o ninguno.

La contrapartida es que un cambio hecho directamente sobre la base, sin pasar por la aplicación, no queda registrado.

## 8. Seguridad

- Los reportes requieren los permisos `auditReport.viewBranches` y `auditReport.viewSessions`, del grupo **Reportes de auditoría**, que por defecto solo tiene el Administrador. Sin permiso, la API responde 403.
- La aplicación no ofrece ninguna operación para modificar o eliminar un registro de auditoría.
- Las tablas de auditoría se incluyen en los respaldos. Restaurar uno las reemplaza por las del archivo, igual que a las demás.
- En el archivo exportado se neutralizan los textos que una planilla interpretaría como fórmulas.

## 9. Dónde está en el código

| Artefacto | Archivo |
|---|---|
| Tablas | `apps/api/src/database/schema/branch-audit.schema.ts` y `session-audit.schema.ts` |
| Escritura de cambios de rama | `apps/api/src/database/branch-audit-trail.ts` |
| Escritura de accesos | `apps/api/src/modules/auth/infrastructure/drizzle-sesion.repository.ts` |
| Reportes en la API | `apps/api/src/modules/audit/` |
| Contratos compartidos | `packages/models/src/schemas/audit.schema.ts` |
| Pantalla | `apps/web/features/admin/auditoria-view.tsx` |
| Pruebas de punta a punta | `apps/api/test/auditoria.e2e-spec.ts` |
