/** Event name for the in-process "a chat message was sent" domain event. */
export const MENSAJE_ENVIADO_EVENT = "mensaje.enviado";

/** Payload published with {@link MENSAJE_ENVIADO_EVENT}. The message's text is left out on purpose. */
export interface MensajeEnviadoEvent {
  mensajeId: string;
  ramaId: string;
  autorId: string;
  destinatarioId: string;
}
