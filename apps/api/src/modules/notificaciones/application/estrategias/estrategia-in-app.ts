import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CANAL_TIEMPO_REAL, type CanalTiempoReal } from "../../domain/canales";
import type { Notificacion } from "../../domain/notificacion";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";
import type { EstrategiaNotificacion } from "./estrategia-notificacion";

/** The mandatory channel: puts the notification in the inbox, then tells the open tabs. */
@Injectable()
export class EstrategiaInApp implements EstrategiaNotificacion {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    @Inject(CANAL_TIEMPO_REAL) private readonly canal: CanalTiempoReal,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EstrategiaInApp.name);
  }

  aplica(): boolean {
    return true;
  }

  async entregar(notificacion: Notificacion): Promise<void> {
    notificacion.entregar();
    await this.notificaciones.guardar(notificacion);

    try {
      const { usuarioId } = notificacion.datos;
      await this.canal.avisar(usuarioId, await this.notificaciones.contarNoLeidas(usuarioId));
    } catch (error) {
      // It is in the inbox already, and the web also polls: a socket failure only delays the badge.
      this.logger.warn(`Real-time notice failed: ${error}`);
    }
  }
}
