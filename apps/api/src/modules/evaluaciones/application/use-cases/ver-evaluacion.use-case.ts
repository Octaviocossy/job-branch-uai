import { Inject, Injectable } from "@nestjs/common";
import type { Evaluacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { EvaluacionNoEncontradaError } from "../../domain/errors/evaluaciones.errors";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";

/** One evaluation, for a party of its branch. To anyone else it does not exist. */
@Injectable()
export class VerEvaluacionUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerEvaluacionUseCase.name);
  }

  async execute(lectorId: string, id: string): Promise<Evaluacion> {
    const hallada = await this.evaluaciones.buscarPorId(id);

    if (!hallada || (hallada.rama.usuarioId !== lectorId && hallada.rama.recruiterUsuarioId !== lectorId)) {
      throw new EvaluacionNoEncontradaError();
    }

    this.logger.debug(`Read evaluacion id=${id}`);

    return hallada.evaluacion.toModel(hallada.rama, lectorId);
  }
}
