import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { VACANTE_PUBLICADA_EVENT, type VacantePublicadaEvent } from "../../../publicaciones/domain/events/vacante-publicada.event";
import { NotificarNuevaVacanteUseCase } from "../use-cases/notificar-nueva-vacante.use-case";

@Injectable()
export class VacantePublicadaListener {
  constructor(
    private readonly notificarNuevaVacante: NotificarNuevaVacanteUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VacantePublicadaListener.name);
  }

  @OnEvent(VACANTE_PUBLICADA_EVENT)
  async handle({ vacanteId }: VacantePublicadaEvent): Promise<void> {
    try {
      await this.notificarNuevaVacante.execute(vacanteId);
    } catch (error) {
      // The vacancy stays unmarked, so the dispatch job tries again.
      this.logger.error(`Failed to notify vacante id=${vacanteId}`, error);
    }
  }
}
