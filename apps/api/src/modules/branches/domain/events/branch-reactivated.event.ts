import type { Participantes } from "../branch.repository";

/** Event name for the in-process "an Administrador reactivated a branch" domain event. */
export const BRANCH_REACTIVATED_EVENT = "branch.reactivated";

/** Payload published with {@link BRANCH_REACTIVATED_EVENT}. */
export interface BranchReactivatedEvent extends Participantes {
  branchId: string;
  autorId: string;
  /** The `Reactivación` Hito of this reactivation, so that each one is told apart. */
  hitoId: string;
}
