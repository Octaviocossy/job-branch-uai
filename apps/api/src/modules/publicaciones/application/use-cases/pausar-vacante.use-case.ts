import { Inject, Injectable } from "@nestjs/common";
import type { Vacante as VacanteModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";
import { cambiarVacante } from "../cambiar-vacante";

@Injectable()
export class PausarVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(PausarVacanteUseCase.name);
  }

  async execute(id: string, recruiterUsuarioId: string): Promise<VacanteModel> {
    const vacante = await cambiarVacante(this.vacantes, id, recruiterUsuarioId, "pausar", (actual) => actual.pausar());
    this.logger.log(`Vacante paused id=${id}`);

    return vacante.toModel();
  }
}
