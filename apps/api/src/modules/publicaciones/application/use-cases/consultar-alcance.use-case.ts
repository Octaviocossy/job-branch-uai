import { Inject, Injectable } from "@nestjs/common";
import type { Cantidad, CriteriosBusqueda } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { SUSCRIPCION_REPOSITORY, type SuscripcionRepository } from "../../domain/suscripcion.repository";

/** How many Postulantes a vacancy would notify. Only the number leaves: a Recruiter never learns who they are. */
@Injectable()
export class ConsultarAlcanceUseCase {
  constructor(
    @Inject(SUSCRIPCION_REPOSITORY) private readonly suscripciones: SuscripcionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ConsultarAlcanceUseCase.name);
  }

  async execute(criterios: CriteriosBusqueda): Promise<Cantidad> {
    this.logger.debug(`Counting reach tecnologias=${criterios.tecnologias.length}`);

    return { cantidad: await this.suscripciones.contarPostulantes(criterios) };
  }
}
