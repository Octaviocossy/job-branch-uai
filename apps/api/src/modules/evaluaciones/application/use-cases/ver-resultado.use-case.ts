import { Inject, Injectable } from "@nestjs/common";
import type { ResultadoEvaluacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { EvaluacionNoEncontradaError, ResultadoNoDisponibleError } from "../../domain/errors/evaluaciones.errors";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";

/**
 * CU-25: the result by technology, for a party of the branch once there is a verdict. It is computed from the
 * evaluation itself, so it never waits for the stored rows. To anyone else it does not exist.
 */
@Injectable()
export class VerResultadoUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerResultadoUseCase.name);
  }

  async execute(lectorId: string, id: string): Promise<ResultadoEvaluacion> {
    const hallada = await this.evaluaciones.buscarPorId(id);

    if (!hallada || (hallada.rama.usuarioId !== lectorId && hallada.rama.recruiterUsuarioId !== lectorId)) {
      throw new EvaluacionNoEncontradaError();
    }

    const { evaluacion, rama } = hallada;

    if (evaluacion.datos.fechaVeredicto === null) {
      throw new ResultadoNoDisponibleError();
    }

    this.logger.debug(`Read the result of evaluacion id=${id}`);

    return { evaluacion: evaluacion.toModel(rama, lectorId), tecnologias: evaluacion.puntajePorTecnologia().map((resultado) => resultado.toModel()) };
  }
}
