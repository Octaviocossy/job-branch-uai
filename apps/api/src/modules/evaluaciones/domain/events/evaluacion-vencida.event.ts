/** Event name for the in-process "a test expired without being started" domain event. */
export const EVALUACION_VENCIDA_EVENT = "evaluacion.vencida";

/** Payload published with {@link EVALUACION_VENCIDA_EVENT}. */
export interface EvaluacionVencidaEvent {
  evaluacionId: string;
  ramaId: string;
  /** The branch's responsible Recruiter, who learns of it. */
  recruiterUsuarioId: string;
  /** The Postulante's name. */
  postulante: string;
  /** The test's title. */
  titulo: string;
}
