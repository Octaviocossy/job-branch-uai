import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";

@Injectable()
export class ExpirarVacantesUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ExpirarVacantesUseCase.name);
  }

  async execute(): Promise<number> {
    const vencidas = await this.vacantes.expirar(hoyArgentina());
    this.logger.log(`Expired ${vencidas} vacante(s)`);

    return vencidas;
  }
}
