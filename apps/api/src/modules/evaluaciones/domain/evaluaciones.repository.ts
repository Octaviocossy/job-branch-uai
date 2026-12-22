import type { ApplicationStatus, Tecnologia } from "@repo/models";
import type { EvaluacionTecnica } from "./evaluacion-tecnica";
import type { PlantillaTest } from "./plantilla-test";

export const REPOSITORIO_EVALUACIONES = Symbol("REPOSITORIO_EVALUACIONES");

/** The branch of an evaluation, as much of it as evaluations need. Only a published one has any. */
export interface RamaDeEvaluacion {
  id: string;
  /** The Postulante. */
  usuarioId: string;
  recruiterUsuarioId: string;
  status: ApplicationStatus;
  archivada: boolean;
  /** When it was last archived or reached a terminal status, even if it is open again; null if never. */
  ultimoCierre: Date | null;
  puesto: string;
  empresa: string;
  postulante: string;
}

/** The ROI, today, of the CvVersion an evaluation's branch applied with. */
export interface RendimientoDelPerfil {
  /** The version's name. */
  perfil: string;
  postulaciones: number;
  /** How many of those applications count as an interview. */
  entrevistas: number;
  /** Whether the evaluation's branch would not count without this evaluation: no interview, no other approved one. */
  soloPorEsta: boolean;
}

export interface EvaluacionConRama {
  evaluacion: EvaluacionTecnica;
  rama: RamaDeEvaluacion;
}

/** Stores evaluations with their answers and, with each one, the Hitos it asks to have recorded in its branch. */
export interface RepositorioEvaluaciones {
  /**
   * Hands `crear` the branch, the template and the branch's evaluations while no other request can change them, and
   * stores the new one, with its deadline reminder if it takes one. Null when the branch or the template does not exist, or the branch is external.
   */
  agregar(
    ramaId: string,
    plantillaId: string,
    crear: (rama: RamaDeEvaluacion, plantilla: PlantillaTest, existentes: readonly EvaluacionTecnica[]) => EvaluacionTecnica,
  ): Promise<EvaluacionConRama | null>;
  /** Hands `cambio` the evaluation and its branch while no other request can change either, and stores it. */
  modificar(id: string, cambio: (evaluacion: EvaluacionTecnica, rama: RamaDeEvaluacion) => void): Promise<EvaluacionConRama | null>;
  buscarPorId(id: string): Promise<EvaluacionConRama | null>;
  /** Those of the branches the Usuario is a party to, or of one of them, the latest assigned first. */
  listar(usuarioId: string, ramaId?: string): Promise<EvaluacionConRama[]>;
  buscarPorRama(ramaId: string): Promise<EvaluacionTecnica[]>;
  /** The names, by Usuario id, of whoever scored an item of the evaluation. */
  nombresDeEvaluadores(evaluacionId: string): Promise<Map<string, string>>;
  /**
   * Ids of the evaluations the sweep has to close: not started by their deadline, being taken past the end of their
   * attempt, or unfinished and assigned before their branch last closed, even if it is open again.
   */
  buscarPorCerrar(ahora: Date): Promise<string[]>;
  /** Marks as `notificado` the pending reminders whose deadline is at most 24 hours away, and returns their evaluations. */
  reclamarRecordatorios(ahora: Date): Promise<EvaluacionConRama[]>;
  /** The technologies that the branch's Vacante asks for; null unless the Recruiter is its responsible. */
  tecnologiasDeRama(ramaId: string, recruiterId: string): Promise<Tecnologia[] | null>;
  /** Of the CvVersion of the branch of an evaluation that exists. */
  rendimientoDelPerfil(evaluacionId: string): Promise<RendimientoDelPerfil>;
}
