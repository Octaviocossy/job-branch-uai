import type { vacantes } from "../../../database/schema/index";
import { Vacante } from "../domain/vacante";

type FilaVacante = typeof vacantes.$inferSelect;

export function vacanteDesdeFila(fila: FilaVacante, empresa: string | null, hoy: string): Vacante {
  if (fila.recruiterUsuarioId === null || fila.estado === null) {
    throw new Error(`Vacante ${fila.id} is external: it has no life cycle`);
  }

  return Vacante.hidratar(
    {
      id: fila.id,
      recruiterUsuarioId: fila.recruiterUsuarioId,
      titulo: fila.titulo,
      empresa,
      empresaId: fila.empresaId,
      descripcion: fila.descripcion,
      tecnologias: fila.tecnologiasRequeridas,
      rangoSalarial: fila.rangoSalarial,
      modalidad: fila.modalidad,
      seniority: fila.seniority,
      estado: fila.estado,
      fechaPublicacion: fila.fechaPublicacion,
      fechaVencimiento: fila.fechaVencimiento,
      fechaCierre: fila.fechaCierre,
    },
    hoy,
  );
}
