import { Inject, Injectable } from "@nestjs/common";
import type { ListarNotificacionesQuery, NotificacionListado } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";

@Injectable()
export class ListarNotificacionesUseCase {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarNotificacionesUseCase.name);
  }

  async execute(usuarioId: string, query: ListarNotificacionesQuery): Promise<NotificacionListado> {
    this.logger.debug(`Listing notificaciones usuario=${usuarioId} vista=${query.vista}`);
    const { items, siguiente } = await this.notificaciones.listar(usuarioId, query);

    return { items: items.map((notificacion) => notificacion.toModel()), siguiente };
  }
}
