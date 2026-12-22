import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { REPOSITORIO_RESULTADOS, type RepositorioResultados } from "../../domain/resultados.repository";

/** RF25, CU-25: stores the result by technology of a corrected evaluation. Repeating it changes nothing. */
@Injectable()
export class ConsolidarResultadosUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    @Inject(REPOSITORIO_RESULTADOS) private readonly resultados: RepositorioResultados,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ConsolidarResultadosUseCase.name);
  }

  async execute(evaluacionId: string): Promise<void> {
    const porTecnologia = (await this.evaluaciones.buscarPorId(evaluacionId))?.evaluacion.puntajePorTecnologia() ?? [];

    // RF_Core_25, flow A.
    if (porTecnologia.length === 0) {
      this.logger.warn(`No result by technology for evaluacion id=${evaluacionId}: only its overall score is kept`);
      return;
    }

    await this.resultados.guardar(evaluacionId, porTecnologia);
    this.logger.debug(`Consolidated the results of evaluacion id=${evaluacionId}`);
  }
}
