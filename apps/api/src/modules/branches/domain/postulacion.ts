import type { Vacante } from "../../publicaciones/domain/vacante";
import { CvNoDisponibleError, PostulacionDuplicadaError, VacanteNoAdmiteRamasError } from "./errors/postulacion.errors";

export interface ContextoPostulacion {
  vacante: Vacante;
  /** The Postulante's non-archived Application to the same vacancy, if any. */
  ramaVigenteId: string | null;
  /** The chosen CvVersion's estado, or null when it is not one of the Postulante's. */
  estadoCv: string | null;
}

/** The rules for applying to a published vacancy. The repository calls it while it holds the vacancy's row. */
export function validarPostulacion({ vacante, ramaVigenteId, estadoCv }: ContextoPostulacion): void {
  // The duplicate goes first: it is the useful answer even once the vacancy has closed.
  if (ramaVigenteId !== null) {
    throw new PostulacionDuplicadaError(ramaVigenteId);
  }

  if (!vacante.admiteRamas()) {
    throw new VacanteNoAdmiteRamasError();
  }

  // Invariant 7: an archived CvVersion backs no new Application.
  if (estadoCv === null || estadoCv === "archivado") {
    throw new CvNoDisponibleError();
  }
}
