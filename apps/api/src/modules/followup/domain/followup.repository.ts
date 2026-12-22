import type { ApplicationStatus, CreateRecordatorioInput, Recordatorio, Recruiter } from "@repo/models";

export const FOLLOWUP_REPOSITORY = Symbol("FOLLOWUP_REPOSITORY");

export interface FollowupBranch {
  ramaId: string;
  usuarioId: string;
  recruiterUsuarioId: string | null;
  company: string;
  role: string;
  status: ApplicationStatus;
  lastUpdated: string;
  recruiter?: Recruiter;
}

export interface FollowupRepository {
  findActiveBranches(usuarioId: string): Promise<FollowupBranch[]>;
  /** Every Postulante's active branches, for the daily reminders. */
  findAllActiveBranches(): Promise<FollowupBranch[]>;
  findBranchById(ramaId: string): Promise<FollowupBranch | null>;
  findRecordatorioByRamaId(ramaId: string): Promise<Recordatorio | null>;
  upsertRecordatorio(input: CreateRecordatorioInput): Promise<Recordatorio>;
}
