import type { ApplicationStatus, Tecnologia } from "@repo/models";

export const ANALYTICS_READ_REPOSITORY = Symbol("ANALYTICS_READ_REPOSITORY");

export interface AnalyticsApplicationRow {
  id: string;
  cvVersionId: string;
  /** The version's name. */
  cvVersion: string;
  /** Who applied, and their name. */
  postulanteId: string;
  postulante: string;
  status: ApplicationStatus;
  techStack: string[];
  source: string | null;
  hitoStatuses: ApplicationStatus[];
  /** What the branch's Feedback names as missing; always empty when the caller may not read it. */
  habilidadesFaltantes: string[];
  /** Whether the branch counts as an interview in a ROI: it had one, or one of its evaluations was approved. */
  entrevistaObtenida: boolean;
  /** What the branch's corrected evaluations measured, one per evaluation and technology; `fecha` is the verdict's. */
  resultados: { tecnologia: Tecnologia; aprobada: boolean; fecha: Date }[];
}

export interface AnalyticsReadRepository {
  /** A Postulante's own branches, or those a Recruiter is responsible for; archived ones included. */
  findApplicationsByUser(userId: string): Promise<AnalyticsApplicationRow[]>;
}
