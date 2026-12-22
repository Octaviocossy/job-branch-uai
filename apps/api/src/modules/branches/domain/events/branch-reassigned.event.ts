import type { Participantes } from "../branch.repository";

/** Event name for the in-process "an Administrador reassigned a branch" domain event. */
export const BRANCH_REASSIGNED_EVENT = "branch.reassigned";

/** Payload published with {@link BRANCH_REASSIGNED_EVENT}. */
export interface BranchReassignedEvent extends Participantes {
  branchId: string;
  autorId: string;
  /** The `Asignación de responsable` Hito of this reassignment, so that each one is told apart. */
  hitoId: string;
  /** The new responsible Recruiter; the previous one is no longer a party to the branch. */
  recruiterUsuarioId: string;
  recruiterNombre: string;
}
