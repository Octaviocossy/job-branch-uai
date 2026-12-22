import { Inject, Injectable } from "@nestjs/common";
import type { CriteriosBusqueda, VacantesPublicadas } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";

@Injectable()
export class ListarVacantesUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarVacantesUseCase.name);
  }

  async execute(criterios: CriteriosBusqueda, usuarioId: string): Promise<VacantesPublicadas> {
    this.logger.debug(`Listing published vacantes usuario=${usuarioId}`);
    const publicadas = await this.vacantes.listarPublicadas(criterios, hoyArgentina(), usuarioId);

    return {
      items: publicadas.map(({ vacante, recruiterNombre, ramaPropiaId }) => ({ ...vacante.toModel(), empresa: vacante.datos.empresa, recruiterNombre, ramaPropiaId })),
    };
  }
}
