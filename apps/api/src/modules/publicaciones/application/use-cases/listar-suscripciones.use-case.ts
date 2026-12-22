import { Inject, Injectable } from "@nestjs/common";
import { MAX_SUSCRIPCIONES_ACTIVAS, type SuscripcionListado } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { SUSCRIPCION_REPOSITORY, type SuscripcionRepository } from "../../domain/suscripcion.repository";

@Injectable()
export class ListarSuscripcionesUseCase {
  constructor(
    @Inject(SUSCRIPCION_REPOSITORY) private readonly suscripciones: SuscripcionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarSuscripcionesUseCase.name);
  }

  async execute(usuarioId: string): Promise<SuscripcionListado> {
    this.logger.debug(`Listing suscripciones usuario=${usuarioId}`);
    const filas = await this.suscripciones.listar(usuarioId);

    return {
      items: filas.map(({ suscripcion, vacantesNotificadas }) => ({ ...suscripcion.toModel(), vacantesNotificadas })),
      activas: filas.filter(({ suscripcion }) => suscripcion.estado === "Activa").length,
      maximo: MAX_SUSCRIPCIONES_ACTIVAS,
    };
  }
}
