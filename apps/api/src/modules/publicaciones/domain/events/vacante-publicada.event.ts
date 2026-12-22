/** Event name for the in-process "a vacancy was published for the first time" domain event. */
export const VACANTE_PUBLICADA_EVENT = "vacante.publicada";

/** Payload published with {@link VACANTE_PUBLICADA_EVENT}. A renewal or a resume never emits it. */
export interface VacantePublicadaEvent {
  vacanteId: string;
}
