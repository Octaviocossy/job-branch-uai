import { Inject, Injectable } from "@nestjs/common";
import type { PreferenciaNotificacion } from "@repo/models";
import type { Notificacion } from "../domain/notificacion";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../domain/notificacion.repository";
import { ORIGEN_NOTIFICACION_REPOSITORY, type OrigenNotificacionRepository } from "../domain/origen-notificacion.repository";
import { EstrategiaEmail } from "./estrategias/estrategia-email";
import { EstrategiaInApp } from "./estrategias/estrategia-in-app";
import type { EstrategiaNotificacion } from "./estrategias/estrategia-notificacion";

/** Delivers a stored notification through every channel its recipient's preference asks for. */
@Injectable()
export class ServicioNotificaciones {
  private readonly estrategias: readonly EstrategiaNotificacion[];

  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    @Inject(ORIGEN_NOTIFICACION_REPOSITORY) private readonly origenes: OrigenNotificacionRepository,
    inApp: EstrategiaInApp,
    email: EstrategiaEmail,
  ) {
    // In-app goes last: it takes the notification out of Pendiente, and only a Pendiente one is dispatched again
    // after a crash.
    this.estrategias = [email, inApp];
  }

  async despachar(notificacion: Notificacion, preferencia: PreferenciaNotificacion): Promise<void> {
    const { tipoOrigen, idOrigen } = notificacion.datos;

    if (!(await this.origenes.sigueVigente(tipoOrigen, idOrigen))) {
      notificacion.cancelar();
      await this.notificaciones.guardar(notificacion);

      return;
    }

    for (const estrategia of this.estrategias) {
      if (estrategia.aplica(preferencia)) {
        await estrategia.entregar(notificacion);
      }
    }
  }
}
