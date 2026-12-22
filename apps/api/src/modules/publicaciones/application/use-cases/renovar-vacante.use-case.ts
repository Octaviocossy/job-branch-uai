import { Inject, Injectable } from "@nestjs/common";
import type { RenovarVacanteInput, Vacante as VacanteModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";
import { cambiarVacante } from "../cambiar-vacante";

/** Emits no event: only the first publication notifies the subscribers (RF_Core_26). */
@Injectable()
export class RenovarVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(RenovarVacanteUseCase.name);
  }

  async execute(id: string, recruiterUsuarioId: string, input: RenovarVacanteInput): Promise<VacanteModel> {
    const vacante = await cambiarVacante(this.vacantes, id, recruiterUsuarioId, "renovar", (actual) => actual.renovar(input.fechaVencimiento, hoyArgentina()));
    this.logger.log(`Vacante renewed id=${id} hasta=${input.fechaVencimiento}`);

    return vacante.toModel();
  }
}
