# Auditoría de ramas y chat

## Propósito

JobBranch registra los cambios posteriores al despliegue de esta funcionalidad en dos historias separadas: una para las ramas de selección y otra para el chat. La auditoría conserva referencias, actores y momentos sin duplicar el texto privado de los mensajes.

## Modelo de datos

### `branch_audit`

| Campo | Uso |
|---|---|
| `id` | Identificador único del registro |
| `branch_id` | Rama relacionada |
| `actor_user_id` | Usuario que ejecutó el cambio |
| `action` | Acción tipada, por ejemplo `BRANCH_CREATED` o `BRANCH_ARCHIVED` |
| `occurred_at` | Momento del servidor |
| `before_snapshot` | Estado público anterior en JSON |
| `after_snapshot` | Estado público posterior en JSON |
| `hito_id` | Hito asociado, cuando corresponde |
| `correlation_id` | Identificador opcional para correlacionar una operación |

Los snapshots usan una lista pública de campos: identificador de rama, estado, archivo, vacante, versión de CV, responsable, fechas, stack técnico, ubicación y origen. Cada uno guarda la rama completa, antes y después del cambio. No guardan notas ni salario del postulante, observaciones privadas de hitos, texto de Feedback, texto de CV, correcciones manuales ni otros datos cifrados.

### `chat_audit`

| Campo | Uso |
|---|---|
| `id` | Identificador único |
| `branch_id` | Rama relacionada |
| `conversation_id` | Conversación relacionada |
| `message_id` | Primer mensaje afectado por una lectura masiva |
| `actor_user_id` | Emisor o lector |
| `recipient_user_id` | Destinatario de un envío |
| `action` | `MESSAGE_SENT` o `MESSAGES_MARKED_READ` |
| `occurred_at` | Momento del servidor |
| `message_count` | Cantidad de mensajes marcados como leídos |

No existe una columna de contenido del mensaje. El texto sigue exclusivamente en `mensajes`.

## Operaciones auditadas

- Creación externa y creación desde una vacante publicada.
- Incorporación de candidatos y clonación de ramas.
- Archivado, desarchivado, reasignación y cambios de estado.
- Alta de hitos y feedback.
- Cambios producidos por asignación, entrega y vencimiento de evaluaciones técnicas.
- Envío de mensajes.
- Lectura masiva de mensajes recibidos.

Los cambios se escriben dentro de la misma transacción que la rama o el mensaje. Si la operación falla, tampoco queda el registro de auditoría.

## Acceso y permisos

Las rutas protegidas son:

- `GET /branches/:id/audit`
- `GET /branches/:id/chat-audit`

Ambas requieren `JwtAuthGuard` y `PermissionsGuard`. La ruta de ramas usa `audit.viewBranch`; la ruta de chat usa `audit.viewChat`. El Administrador puede consultar cualquier rama. El postulante y el recruiter pueden consultar únicamente las ramas de las que forman parte. El registro de un feedback (`FEEDBACK_ADDED`) lo reciben solo quien trabaja en la rama y el Administrador. Un usuario ajeno recibe una respuesta de rama inexistente y no puede descubrir registros.

## Retención y respaldo

Los registros no tienen fecha de vencimiento ni borrado automático. La migración agrega índices por rama y fecha; los identificadores no usan claves externas en cascada para que una eliminación o un reset no borre silenciosamente la historia.

Las tablas se incluyen en los respaldos JSON, restauraciones y rotaciones existentes. Los snapshots JSON se serializan junto con el resto de los datos.

## Migración

La migración `0026_branch_chat_audit.sql` crea `branch_audit`, `chat_audit` y sus índices. El sistema aplica nuevas auditorías solo después de desplegar esta migración; los datos anteriores no reciben retroauditoría artificial.

## Operación técnica

Los desarrolladores deben ejecutar las migraciones y verificar:

1. Un cambio de rama genera una fila con antes y después públicos.
2. Un envío genera `MESSAGE_SENT` sin contenido.
3. Una lectura genera `MESSAGES_MARKED_READ` y el número de mensajes.
4. Una transacción revertida no deja auditoría.
5. Un usuario ajeno no puede leer los registros.
6. Los respaldos incluyen ambas tablas.
