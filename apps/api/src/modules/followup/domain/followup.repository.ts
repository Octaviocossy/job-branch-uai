import type { ApplicationStatus, CreateRecordatorioInput, FollowupContacto, Recordatorio } from "@repo/models";

export const FOLLOWUP_REPOSITORY = Symbol("FOLLOWUP_REPOSITORY");

/** The `FollowupThresholds` of the API's environment, which the daily job and every screen share. */
export const FOLLOWUP_THRESHOLDS = Symbol("FOLLOWUP_THRESHOLDS");

export interface FollowupBranch {
  ramaId: string;
  usuarioId: string;
  recruiterUsuarioId: string | null;
  company: string;
  role: string;
  status: ApplicationStatus;
  lastUpdated: string;
  /** Who whoever works on the branch writes to; null on an external branch with no typed Recruiter contact. */
  contacto: FollowupContacto | null;
}

export interface FollowupRepository {
  /** The active branches the user works on: those they answer for, and their own external ones (invariant 26). */
  findActiveBranches(usuarioId: string): Promise<FollowupBranch[]>;
  /** Every active branch, for the daily reminders. */
  findAllActiveBranches(): Promise<FollowupBranch[]>;
  findBranchById(ramaId: string): Promise<FollowupBranch | null>;
  /** The latest Recordatorio of each of those branches that has one, by branch id. */
  findRecordatorios(ramaIds: string[]): Promise<Map<string, Recordatorio>>;
  /** Writes over the branch's latest Recordatorio, or creates its first one. */
  upsertRecordatorio(input: CreateRecordatorioInput): Promise<Recordatorio>;
}
