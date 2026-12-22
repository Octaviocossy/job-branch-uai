import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { VacanteNoEncontradaError } from "../../domain/errors/publicaciones.errors";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";

@Injectable()
export class DescartarVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(DescartarVacanteUseCase.name);
  }

  async execute(id: string, recruiterUsuarioId: string): Promise<void> {
    const vacante = await this.vacantes.buscarPropia(id, recruiterUsuarioId);

    vacante?.descartarBorrador();

    if (!vacante || !(await this.vacantes.descartar(vacante))) {
      throw new VacanteNoEncontradaError();
    }

    this.logger.log(`Draft vacante discarded id=${id}`);
  }
}
