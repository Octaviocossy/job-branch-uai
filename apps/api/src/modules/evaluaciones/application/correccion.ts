import type { Correccion } from "@repo/models";
import { EvaluacionNoEncontradaError, IntentoCerradoError } from "../domain/errors/evaluaciones.errors";
import type { EvaluacionConRama, RamaDeEvaluacion, RepositorioEvaluaciones } from "../domain/evaluaciones.repository";
import type { OperacionDeEvaluacion, PonerAlDiaUseCase } from "./use-cases/poner-al-dia.use-case";

/** To anyone but the branch's responsible Recruiter, read each time, the evaluation does not exist. */
function exigirResponsable(rama: RamaDeEvaluacion | undefined, recruiterId: string): void {
  if (rama?.recruiterUsuarioId !== recruiterId) {
    throw new EvaluacionNoEncontradaError();
  }
}

/**
 * Something the responsible Recruiter does to an evaluation to correct it, brought up to date first. It is checked
 * again once the branch is locked, because it may have been reassigned meanwhile.
 */
export async function comoResponsable(
  evaluaciones: RepositorioEvaluaciones,
  ponerAlDia: PonerAlDiaUseCase,
  recruiterId: string,
  id: string,
  operacion?: OperacionDeEvaluacion,
): Promise<EvaluacionConRama> {
  exigirResponsable((await evaluaciones.buscarPorId(id))?.rama, recruiterId);

  const alDia = await ponerAlDia.execute(
    id,
    operacion &&
      ((evaluacion, rama, ahora) => {
        exigirResponsable(rama, recruiterId);
        operacion(evaluacion, rama, ahora);
      }),
  );

  if (!alDia) {
    throw new EvaluacionNoEncontradaError();
  }

  // A read goes on with what the branch and the clock decided; a write does not.
  if (operacion && !alDia.aplicada) {
    throw new IntentoCerradoError(alDia.evaluacion.estado);
  }

  return alDia;
}

/** The correction of an evaluation, with the names of whoever scored each item. */
export async function correccionDe(evaluaciones: RepositorioEvaluaciones, { evaluacion, rama }: EvaluacionConRama, recruiterId: string): Promise<Correccion> {
  return evaluacion.toCorreccion(rama, recruiterId, await evaluaciones.nombresDeEvaluadores(evaluacion.id));
}
