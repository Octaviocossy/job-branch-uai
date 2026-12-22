import { Inject, Injectable } from "@nestjs/common";
import type { Cantidad, CriteriosBusqueda } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";

@Injectable()
export class PrevisualizarCoincidenciasUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(PrevisualizarCoincidenciasUseCase.name);
  }

  async execute(criterios: CriteriosBusqueda): Promise<Cantidad> {
    this.logger.debug(`Previewing matches tecnologias=${criterios.tecnologias.length}`);

    return { cantidad: await this.vacantes.contarPublicadas(criterios, hoyArgentina()) };
  }
}
