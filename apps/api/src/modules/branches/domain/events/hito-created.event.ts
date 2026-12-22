import type { ApplicationStatus, Hito } from "@repo/models";
import type { Participantes } from "../branch.repository";

/** Event name for the in-process "a hito was appended to a branch" domain event. */
export const HITO_CREATED_EVENT = "hito.created";

/** Payload published with {@link HITO_CREATED_EVENT}. */
export interface HitoCreatedEvent extends Participantes {
  branchId: string;
  hito: Hito;
  autorId: string;
  /** The branch's status before this hito; null when the process has just started. */
  estadoAnterior: ApplicationStatus | null;
}
