/** Event name for the in-process "a test got its verdict" domain event. */
export const EVALUACION_CORREGIDA_EVENT = "evaluacion.corregida";

/** Payload published with {@link EVALUACION_CORREGIDA_EVENT}. */
export interface EvaluacionCorregidaEvent {
  evaluacionId: string;
  ramaId: string;
  /** The Postulante who took it. */
  usuarioId: string;
  /** The branch's responsible Recruiter. */
  recruiterUsuarioId: string;
  /** Who issued the verdict; null when the application did, with no code left to score. */
  evaluadorId: string | null;
  /** The Postulante's name. */
  postulante: string;
  puesto: string;
  /** The test's title. */
  titulo: string;
  aprobada: boolean;
  puntajeObtenido: number;
  puntajeMaximo: number;
}
