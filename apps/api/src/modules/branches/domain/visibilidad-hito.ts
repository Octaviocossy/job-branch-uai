import type { HitoTipo } from "@repo/models";

/**
 * Each party writes for itself: the Postulante's texts never reach a Recruiter, nor a Recruiter's (or the
 * Administrador's) the Postulante (invariant 25). The texts the application writes are for both: SYSTEM's, and who
 * became responsible, whoever assigned them.
 */
export function puedeLeer(viewerId: string, duenoId: string, { autorId, tipo }: { autorId: string | null; tipo: HitoTipo }): boolean {
  if (autorId === null || tipo === "Asignación de responsable") {
    return true;
  }

  return viewerId === duenoId ? autorId === duenoId : autorId !== duenoId;
}
