/** Event name for the in-process "a test was assigned to a branch" domain event. */
export const EVALUACION_ASIGNADA_EVENT = "evaluacion.asignada";

/** Payload published with {@link EVALUACION_ASIGNADA_EVENT}. */
export interface EvaluacionAsignadaEvent {
  evaluacionId: string;
  ramaId: string;
  /** The Postulante who has to take it. */
  usuarioId: string;
  /** The test's title. */
  titulo: string;
  fechaLimite: Date;
}
