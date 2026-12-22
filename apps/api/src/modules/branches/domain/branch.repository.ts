import type { Application, CreateApplicationInput, CreateFeedbackInput, CreateHitoInput, Feedback, Hito } from "@repo/models";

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

export interface BranchRepository {
  findAllByUser(userId: string, options?: FindAllByUserOptions): Promise<Application[]>;
  findById(id: string, userId: string): Promise<Application | null>;
  create(userId: string, input: CreateApplicationInput): Promise<Application>;
  /** Applies to a published vacancy; throws a `PostulacionError` when `validarPostulacion` refuses it. */
  crearDesdeVacante(userId: string, vacanteId: string, cvVersionId: string): Promise<Application>;
  /** Only its owner can clone a branch. */
  clone(id: string, userId: string): Promise<Application | null>;
  archive(id: string, userId: string): Promise<ArchiveResult | null>;
  addHito(id: string, userId: string, input: CreateHitoInput): Promise<AddHitoResult | null>;
  addFeedback(branchId: string, hitoId: string, userId: string, input: CreateFeedbackInput): Promise<Feedback | null>;
}
