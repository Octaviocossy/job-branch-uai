import type { Application, ApplicationStatus, BranchSummary, CloneApplicationInput, CreateApplicationInput, CreateFeedbackInput, Feedback, Hito, HitoTipo } from "@repo/models";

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
  /** The `Archivo` Hito the archiving appended. */
  hito: Hito;
}

/** A Hito ready to persist; the database stamps `registradoEn`. */
export interface NuevoHito {
  tipo: HitoTipo;
  date: string;
  status: ApplicationStatus;
  observaciones?: string;
  daysInStage?: number;
  fechaRecordatorioFollowUp?: string;
}

/** A Feedback ready to persist: the interview's date and type are its Hito's, never the caller's. */
export type NuevoFeedback = CreateFeedbackInput & Pick<Feedback, "fechaEntrevista" | "tipoEntrevista">;

/** Which CvVersion a branch was applied with, and whose it is. */
export interface CvDeRama {
  cvVersionId: string;
  postulanteId: string;
}

/** Which Recruiter a reassignment replaces, and with whom. */
export interface CambioDeResponsable {
  anteriorId: string;
  recruiterId: string;
}

/** Reads reach both parties of a branch; writes only the one that works on its kind (invariant 26). */
export interface BranchRepository {
  findAllByUser(userId: string, options?: FindAllByUserOptions): Promise<Application[]>;
  /** Also carries the cover letter of its CvVersion, which no other read does. */
  findById(id: string, userId: string): Promise<Application | null>;
  /** Null when the caller is not the branch's responsible Recruiter. */
  buscarCvDeRama(branchId: string, recruiterId: string): Promise<CvDeRama | null>;
  /** Records a process found outside JobBranch; throws a `PostulacionError` when the CvVersion is not usable. */
  create(userId: string, input: CreateApplicationInput): Promise<Application>;
  /** Applies to a published vacancy; throws a `PostulacionError` when `validarPostulacion` refuses it. */
  crearDesdeVacante(userId: string, vacanteId: string, cvVersionId: string): Promise<Application>;
  /** Copies Postulante and CvVersion into a new process; null when the caller does not manage the branch. */
  clone(id: string, userId: string, destino: CloneApplicationInput): Promise<AddHitoResult | null>;
  /** Opens a branch on the Recruiter's own published vacancy with the Postulante's Output Profile. */
  agregarCandidato(recruiterId: string, vacanteId: string, postulanteId: string): Promise<AddHitoResult>;
  /** Flags the branch as archived, keeping its status; null when the caller does not manage it or it is archived already. */
  archive(id: string, userId: string, motivo: string): Promise<ArchiveResult | null>;
  /** Null when the caller does not manage the branch, it is archived or its process has ended. */
  addHito(id: string, userId: string, hito: NuevoHito): Promise<AddHitoResult | null>;
  /**
   * Null when the caller does not manage the branch or the Hito is not on it. Throws a `PostulacionError` when the
   * Hito already has its Feedback: nothing changes a Feedback once saved.
   */
  addFeedback(branchId: string, hitoId: string, userId: string, feedback: NuevoFeedback): Promise<Feedback | null>;
  /** Null when the caller does not manage the branch, or the Hito is not on it or has no Feedback. */
  findFeedback(branchId: string, hitoId: string, userId: string): Promise<Feedback | null>;

  // What follows is the Administrador's, who is party to no branch.

  /** Every branch of both kinds, archived included, most recent first. */
  listarTodas(): Promise<BranchSummary[]>;
  buscarResumen(id: string): Promise<BranchSummary | null>;
  /** Changes the responsible Recruiter and appends the Hito; null when no active published branch has the id. */
  reasignar(id: string, cambio: CambioDeResponsable, autorId: string, hito: NuevoHito): Promise<Hito | null>;
  /**
   * Clears `archived` and appends the Hito; null when no archived branch has the id. Throws a `PostulacionError` when
   * its Postulante has another active branch on the same published vacancy (invariant 17).
   */
  reactivar(id: string, autorId: string, hito: NuevoHito): Promise<Hito | null>;
}
