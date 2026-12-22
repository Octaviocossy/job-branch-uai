import { Inject, Injectable } from "@nestjs/common";
import type { NoLeidas } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";

@Injectable()
export class ContarNoLeidasUseCase {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ContarNoLeidasUseCase.name);
  }

  async execute(usuarioId: string): Promise<NoLeidas> {
    this.logger.debug(`Counting unread usuario=${usuarioId}`);

    return { noLeidas: await this.notificaciones.contarNoLeidas(usuarioId) };
  }
}
