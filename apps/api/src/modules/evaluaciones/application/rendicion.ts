import { EvaluacionNoEncontradaError, IntentoCerradoError } from "../domain/errors/evaluaciones.errors";
import type { EvaluacionConRama, RepositorioEvaluaciones } from "../domain/evaluaciones.repository";
import type { OperacionDeEvaluacion, PonerAlDiaUseCase } from "./use-cases/poner-al-dia.use-case";

/**
 * Something the Postulante does to their own evaluation, brought up to date first. To anyone else, the branch's
 * Recruiter included, it does not exist; whoever may not act is refused before anything changes.
 */
export async function comoPostulante(
  evaluaciones: RepositorioEvaluaciones,
  ponerAlDia: PonerAlDiaUseCase,
  postulanteId: string,
  id: string,
  operacion?: OperacionDeEvaluacion,
): Promise<EvaluacionConRama> {
  const hallada = await evaluaciones.buscarPorId(id);

  if (hallada?.rama.usuarioId !== postulanteId) {
    throw new EvaluacionNoEncontradaError();
  }

  const alDia = await ponerAlDia.execute(id, operacion);

  if (!alDia) {
    throw new EvaluacionNoEncontradaError();
  }

  if (!alDia.aplicada) {
    throw new IntentoCerradoError(alDia.evaluacion.estado);
  }

  return alDia;
}
