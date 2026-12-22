import { Inject, Injectable } from "@nestjs/common";
import type { MisPublicaciones } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";

@Injectable()
export class ListarMisPublicacionesUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarMisPublicacionesUseCase.name);
  }

  async execute(recruiterUsuarioId: string): Promise<MisPublicaciones> {
    this.logger.debug(`Listing vacantes recruiter=${recruiterUsuarioId}`);
    const publicaciones = await this.vacantes.listarPorRecruiter(recruiterUsuarioId);

    return { items: publicaciones.map(({ vacante, ramas, ramasActivas }) => ({ ...vacante.toModel(), empresa: vacante.datos.empresa, ramas, ramasActivas })) };
  }
}
