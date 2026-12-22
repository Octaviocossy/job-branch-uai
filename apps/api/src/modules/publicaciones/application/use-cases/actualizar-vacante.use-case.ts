import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { GuardarVacanteInput, Vacante as VacanteModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { VACANTE_PUBLICADA_EVENT, type VacantePublicadaEvent } from "../../domain/events/vacante-publicada.event";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";
import { cambiarVacante } from "../cambiar-vacante";
import { datosDesde } from "../datos-vacante";

@Injectable()
export class ActualizarVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(ActualizarVacanteUseCase.name);
  }

  async execute(id: string, recruiterUsuarioId: string, input: GuardarVacanteInput): Promise<VacanteModel> {
    const vacante = await cambiarVacante(this.vacantes, id, recruiterUsuarioId, "editar", (actual) => {
      actual.editar(datosDesde(input));

      if (input.publicar) {
        actual.publicar(hoyArgentina(), new Date());
      }
    });

    if (input.publicar) {
      // Emit AFTER persistence succeeds — never before (see §7).
      this.eventEmitter.emit(VACANTE_PUBLICADA_EVENT, { vacanteId: vacante.id } satisfies VacantePublicadaEvent);
    }

    this.logger.log(`Vacante updated id=${id} estado=${vacante.estado}`);

    return vacante.toModel();
  }
}
