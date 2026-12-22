# Auditoría de ramas y chat

## Qué se registra

JobBranch conserva una historia técnica de las acciones realizadas sobre las ramas de selección y sobre el chat.

### Ramas

Se registra, entre otros cambios:

- Cuando se crea una rama.
- Cuando cambia su estado.
- Cuando se agrega un hito o feedback.
- Cuando se archiva o reactiva.
- Cuando cambia el responsable.
- Cuando se incorpora un candidato o se clona una rama.

Cada registro indica quién hizo el cambio, cuándo ocurrió y qué datos públicos cambiaron.

## Chat

Se registra:

- Cuando una persona envía un mensaje.
- Cuando una persona marca mensajes recibidos como leídos.
- Qué rama y conversación están relacionadas.
- Cuántos mensajes se marcaron como leídos.

No se guarda una copia del texto del mensaje en la auditoría. El mensaje sigue disponible en el chat para las personas autorizadas.

## Quién puede consultarla

- El Administrador puede consultar la auditoría de todas las ramas.
- El postulante puede consultar las ramas en las que participa.
- El recruiter puede consultar las ramas que gestiona.
- Que se cargó un feedback lo ven solo quien trabaja en la rama y el Administrador.
- Otra persona no puede consultar la historia de una rama ajena.

## Privacidad

La auditoría evita copiar datos privados o sensibles:

- No guarda notas ni salario del postulante.
- No guarda texto privado de hitos.
- No guarda texto de feedback.
- No guarda CV, carta de presentación ni correcciones manuales.
- No guarda una segunda copia del contenido del chat.

## Retención

Los registros de auditoría no se eliminan automáticamente. Permanecen disponibles mientras existan los respaldos correspondientes y la base de datos del sistema.
