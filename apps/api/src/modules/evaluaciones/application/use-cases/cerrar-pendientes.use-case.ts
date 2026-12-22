import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** The sweep that expires what nobody started in time, and cancels what a lost branch event left behind (ADR-0106). */
@Injectable()
export class CerrarPendientesUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(CerrarPendientesUseCase.name);
  }

  async execute(): Promise<void> {
    for (const id of await this.evaluaciones.buscarPorCerrar(new Date())) {
      try {
        await this.ponerAlDia.execute(id);
      } catch (error) {
        this.logger.error(`Failed to close evaluacion id=${id}`, error);
      }
    }
  }
}
