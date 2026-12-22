import type { Application, CloneApplicationInput, CreateApplicationInput, CreateFeedbackInput, CreateHitoInput, Feedback, Hito } from "@repo/models";

export const BRANCH_REPOSITORY = Symbol("BRANCH_REPOSITORY");

export interface FindAllByUserOptions {
  archived?: boolean;
}

/** The two parties of a branch; `recruiterUsuarioId` is null when its vacancy is external. */
export interface Participantes {
  usuarioId: string;
  recruiterUsuarioId: string | null;
}

export interface AddHitoResult extends Participantes {
  application: Application;
  hito: Hito;
}

export interface ArchiveResult extends Participantes {
  application: Application;
}

/** Reads reach both parties of a branch; writes only the one that works on its kind (invariant 26). */
export interface BranchRepository {
  findAllByUser(userId: string, options?: FindAllByUserOptions): Promise<Application[]>;
  findById(id: string, userId: string): Promise<Application | null>;
  /** Records a process found outside JobBranch; throws a `PostulacionError` when the CvVersion is not usable. */
  create(userId: string, input: CreateApplicationInput): Promise<Application>;
  /** Applies to a published vacancy; throws a `PostulacionError` when `validarPostulacion` refuses it. */
  crearDesdeVacante(userId: string, vacanteId: string, cvVersionId: string): Promise<Application>;
  /** Copies Postulante and CvVersion into a new process; null when the caller does not manage the branch. */
  clone(id: string, userId: string, destino: CloneApplicationInput): Promise<AddHitoResult | null>;
  /** Opens a branch on the Recruiter's own published vacancy with the Postulante's Output Profile. */
  agregarCandidato(recruiterId: string, vacanteId: string, postulanteId: string): Promise<AddHitoResult>;
  archive(id: string, userId: string): Promise<ArchiveResult | null>;
  addHito(id: string, userId: string, input: CreateHitoInput): Promise<AddHitoResult | null>;
  addFeedback(branchId: string, hitoId: string, userId: string, input: CreateFeedbackInput): Promise<Feedback | null>;
}
