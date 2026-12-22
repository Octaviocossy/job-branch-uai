import { Inject, Injectable } from "@nestjs/common";
import type { Vacante as VacanteModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";
import { cambiarVacante } from "../cambiar-vacante";

@Injectable()
export class ReanudarVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ReanudarVacanteUseCase.name);
  }

  async execute(id: string, recruiterUsuarioId: string): Promise<VacanteModel> {
    const vacante = await cambiarVacante(this.vacantes, id, recruiterUsuarioId, "reanudar", (actual) => actual.reanudar());
    this.logger.log(`Vacante resumed id=${id}`);

    return vacante.toModel();
  }
}
