/** Event name for the in-process "a test not yet started is about to expire" domain event. */
export const EVALUACION_POR_VENCER_EVENT = "evaluacion.por-vencer";

/** Payload published with {@link EVALUACION_POR_VENCER_EVENT}. */
export interface EvaluacionPorVencerEvent {
  evaluacionId: string;
  ramaId: string;
  /** The Postulante who has to take it. */
  usuarioId: string;
  /** The test's title. */
  titulo: string;
  fechaLimite: Date;
}
