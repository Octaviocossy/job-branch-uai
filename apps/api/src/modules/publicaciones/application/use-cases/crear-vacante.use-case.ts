import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { GuardarVacanteInput, Vacante as VacanteModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { VACANTE_PUBLICADA_EVENT, type VacantePublicadaEvent } from "../../domain/events/vacante-publicada.event";
import { Vacante } from "../../domain/vacante";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";
import { datosDesde } from "../datos-vacante";

@Injectable()
export class CrearVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(CrearVacanteUseCase.name);
  }

  async execute(recruiterUsuarioId: string, input: GuardarVacanteInput): Promise<VacanteModel> {
    this.logger.debug(`Creating vacante recruiter=${recruiterUsuarioId} publicar=${input.publicar}`);
    const vacante = Vacante.borrador(recruiterUsuarioId, datosDesde(input));

    if (input.publicar) {
      vacante.publicar(hoyArgentina(), new Date());
    }

    await this.vacantes.agregar(vacante);

    if (input.publicar) {
      // Emit AFTER persistence succeeds — never before (see §7).
      this.eventEmitter.emit(VACANTE_PUBLICADA_EVENT, { vacanteId: vacante.id } satisfies VacantePublicadaEvent);
    }

    this.logger.log(`Vacante created id=${vacante.id} estado=${vacante.estado}`);

    return vacante.toModel();
  }
}
