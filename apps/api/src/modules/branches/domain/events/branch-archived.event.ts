import type { Application } from "@repo/models";
import type { Participantes } from "../branch.repository";

/** Event name for the in-process "a branch was archived" domain event. */
export const BRANCH_ARCHIVED_EVENT = "branch.archived";

/** Payload published with {@link BRANCH_ARCHIVED_EVENT}. */
export interface BranchArchivedEvent extends Participantes {
  branch: Application;
  autorId: string;
  /** The `Archivo` Hito of this archiving, so that each one is told apart. */
  hitoId: string;
}
