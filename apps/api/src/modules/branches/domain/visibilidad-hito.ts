import { type HitoTipo, hitoDeEvaluacionSchema } from "@repo/models";

/** Their text is written by the application itself, whoever caused the Hito. */
const TEXTO_DE_LA_APLICACION: ReadonlySet<HitoTipo> = new Set<HitoTipo>(["Asignación de responsable", ...hitoDeEvaluacionSchema.options]);

/**
 * Each party writes for itself: the Postulante's texts never reach a Recruiter, nor a Recruiter's (or the
 * Administrador's) the Postulante (invariant 25). The texts the application writes are for both: SYSTEM's, who became
 * responsible whoever assigned them, and what happened to a technical evaluation.
 */
export function puedeLeer(viewerId: string, duenoId: string, { autorId, tipo }: { autorId: string | null; tipo: HitoTipo }): boolean {
  if (autorId === null || TEXTO_DE_LA_APLICACION.has(tipo)) {
    return true;
  }

  return viewerId === duenoId ? autorId === duenoId : autorId !== duenoId;
}
