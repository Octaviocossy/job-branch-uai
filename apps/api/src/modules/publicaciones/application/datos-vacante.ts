import type { GuardarVacanteInput } from "@repo/models";
import type { DatosVacante } from "../domain/vacante";

/** The entity's data for a create or edit request: what a draft leaves out is stored as empty. */
export function datosDesde(input: GuardarVacanteInput): DatosVacante {
  return {
    titulo: input.titulo,
    empresa: input.empresa || null,
    descripcion: input.descripcion ?? "",
    tecnologias: input.tecnologias ?? [],
    modalidad: input.modalidad ?? null,
    seniority: input.seniority ?? null,
    fechaVencimiento: input.fechaVencimiento ?? null,
  };
}
