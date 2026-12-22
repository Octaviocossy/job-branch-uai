import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_RESULTADOS, type RepositorioResultados } from "../../domain/resultados.repository";
import { ConsolidarResultadosUseCase } from "./consolidar-resultados.use-case";

/** The sweep that stores the results a lost `evaluacion.corregida` left out of the metrics (ADR-0106). */
@Injectable()
export class ConsolidarPendientesUseCase {
  constructor(
    @Inject(REPOSITORIO_RESULTADOS) private readonly resultados: RepositorioResultados,
    private readonly consolidarResultados: ConsolidarResultadosUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ConsolidarPendientesUseCase.name);
  }

  async execute(): Promise<void> {
    for (const id of await this.resultados.buscarSinConsolidar()) {
      try {
        await this.consolidarResultados.execute(id);
      } catch (error) {
        this.logger.error(`Failed to consolidate the results of evaluacion id=${id}`, error);
      }
    }
  }
}
