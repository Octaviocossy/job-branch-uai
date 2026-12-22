import { Inject, Injectable } from "@nestjs/common";
import type { CerrarVacanteInput, Vacante as VacanteModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { RamasActivasError } from "../../domain/errors/publicaciones.errors";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";
import { cambiarVacante } from "../cambiar-vacante";

/** Closing is final. Its active Applications go on; the Recruiter confirms knowing how many there are. */
@Injectable()
export class CerrarVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(CerrarVacanteUseCase.name);
  }

  async execute(id: string, recruiterUsuarioId: string, input: CerrarVacanteInput): Promise<VacanteModel> {
    const vacante = await cambiarVacante(this.vacantes, id, recruiterUsuarioId, "cerrar", async (actual) => {
      actual.cerrar(new Date());

      const ramasActivas = input.confirmar ? 0 : await this.vacantes.contarRamasActivas(id);

      if (ramasActivas > 0) {
        throw new RamasActivasError(ramasActivas);
      }
    });
    this.logger.log(`Vacante closed id=${id}`);

    return vacante.toModel();
  }
}
