import { TransicionVacanteInvalidaError, VacanteNoEncontradaError } from "../domain/errors/publicaciones.errors";
import type { Vacante } from "../domain/vacante";
import type { VacanteRepository } from "../domain/vacante.repository";

/** Loads a Recruiter's own vacancy, applies the change and stores it, unless another request changed its state first. */
export async function cambiarVacante(
  vacantes: VacanteRepository,
  id: string,
  recruiterUsuarioId: string,
  accion: string,
  cambio: (vacante: Vacante) => void | Promise<void>,
): Promise<Vacante> {
  const vacante = await vacantes.buscarPropia(id, recruiterUsuarioId);

  if (!vacante) {
    throw new VacanteNoEncontradaError();
  }

  await cambio(vacante);

  if (!(await vacantes.guardar(vacante))) {
    const actual = await vacantes.buscarPropia(id, recruiterUsuarioId);

    throw actual ? new TransicionVacanteInvalidaError(actual.estado, accion) : new VacanteNoEncontradaError();
  }

  return vacante;
}
