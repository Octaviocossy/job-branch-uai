/** Event name for the in-process "an Application needs a follow-up" domain event. */
export const RECORDATORIO_PENDIENTE_EVENT = "recordatorio.pendiente";

/** Payload published with {@link RECORDATORIO_PENDIENTE_EVENT}, daily while pending. `lastUpdated` identifies the inactivity period. */
export interface RecordatorioPendienteEvent {
  ramaId: string;
  usuarioId: string;
  recruiterUsuarioId: string | null;
  lastUpdated: string;
  diasInactividad: number;
}
