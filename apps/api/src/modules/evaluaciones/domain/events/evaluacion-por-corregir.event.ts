/** Event name for the in-process "a delivered test has code left to score" domain event. */
export const EVALUACION_POR_CORREGIR_EVENT = "evaluacion.por-corregir";

/** Payload published with {@link EVALUACION_POR_CORREGIR_EVENT}. */
export interface EvaluacionPorCorregirEvent {
  evaluacionId: string;
  ramaId: string;
  /** The branch's responsible Recruiter, who has to correct it. */
  recruiterUsuarioId: string;
  /** The Postulante's name. */
  postulante: string;
  puesto: string;
  /** The test's title. */
  titulo: string;
}
