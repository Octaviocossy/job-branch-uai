import type { CvVersionEstado } from "@repo/models";
import type { Vacante } from "../../publicaciones/domain/vacante";
import { CvNoDisponibleError, PostulacionDuplicadaError, VacanteNoAdmiteRamasError } from "./errors/postulacion.errors";

export interface ContextoPostulacion {
  vacante: Vacante;
  /** The Postulante's non-archived Application to the same vacancy, if any. */
  ramaVigenteId: string | null;
  /** The chosen CvVersion's estado, or null when it is not one of the Postulante's. */
  estadoCv: CvVersionEstado | null;
}

/** Whether a CvVersion can back a new branch: it has a file (invariant 5) and is not archived (invariant 7). */
export function esCvUtilizable(estado: CvVersionEstado | null): boolean {
  return estado === "disponible" || estado === "seleccionado_salida";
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

  if (!esCvUtilizable(estadoCv)) {
    throw new CvNoDisponibleError();
  }
}
