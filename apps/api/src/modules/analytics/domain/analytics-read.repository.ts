import type { ApplicationStatus } from "@repo/models";

export const ANALYTICS_READ_REPOSITORY = Symbol("ANALYTICS_READ_REPOSITORY");

export interface AnalyticsApplicationRow {
  id: string;
  cvVersionId: string;
  /** The version's name. */
  cvVersion: string;
  /** The name of whoever applied. */
  postulante: string;
  status: ApplicationStatus;
  techStack: string[];
  source: string | null;
  hitoStatuses: ApplicationStatus[];
  /** What the branch's Feedback names as missing; always empty when the caller may not read it. */
  habilidadesFaltantes: string[];
}

export interface AnalyticsReadRepository {
  /** A Postulante's own branches, or those a Recruiter is responsible for; archived ones included. */
  findApplicationsByUser(userId: string): Promise<AnalyticsApplicationRow[]>;
}
