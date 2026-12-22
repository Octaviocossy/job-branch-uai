import { Inject, Injectable } from "@nestjs/common";
import type { Notificacion as NotificacionModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";

@Injectable()
export class MarcarNoLeidaUseCase {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(MarcarNoLeidaUseCase.name);
  }

  async execute(id: string, usuarioId: string): Promise<NotificacionModel | null> {
    this.logger.debug(`Marking unread notificacion id=${id}`);
    const notificacion = await this.notificaciones.buscar(id, usuarioId);

    if (!notificacion) {
      return null;
    }

    notificacion.marcarNoLeida();
    await this.notificaciones.guardar(notificacion);

    return notificacion.toModel();
  }
}
