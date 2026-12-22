import { Inject, Injectable } from "@nestjs/common";
import type { NoLeidas } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";

@Injectable()
export class MarcarTodasLeidasUseCase {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(MarcarTodasLeidasUseCase.name);
  }

  async execute(usuarioId: string): Promise<NoLeidas> {
    await this.notificaciones.marcarTodasLeidas(usuarioId, new Date());
    this.logger.log(`All notificaciones read usuario=${usuarioId}`);

    // Counted again: one may have arrived meanwhile.
    return { noLeidas: await this.notificaciones.contarNoLeidas(usuarioId) };
  }
}
