import { Inject, Injectable } from "@nestjs/common";
import type { AperturaNotificacion, TipoOrigen } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import type { ContextoSeguridad } from "../../../security/domain/contexto-seguridad";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";
import { ORIGEN_NOTIFICACION_REPOSITORY, type OrigenNotificacionRepository } from "../../domain/origen-notificacion.repository";

/** The Accion the origin's own screen needs. Evaluations have no screen yet. */
const ACCION_POR_ORIGEN: Record<TipoOrigen, string | null> = { Vacante: "vacante.view", Rama: "branch.view", Chat: "chat.list", Evaluacion: null };

/** Marks the notification as read and says whether its origin can still be opened (RF_Core_29). */
@Injectable()
export class AbrirNotificacionUseCase {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    @Inject(ORIGEN_NOTIFICACION_REPOSITORY) private readonly origenes: OrigenNotificacionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(AbrirNotificacionUseCase.name);
  }

  async execute(id: string, usuarioId: string, contexto: ContextoSeguridad): Promise<AperturaNotificacion | null> {
    this.logger.debug(`Opening notificacion id=${id}`);
    const notificacion = await this.notificaciones.buscar(id, usuarioId);

    if (!notificacion) {
      return null;
    }

    notificacion.marcarLeida(new Date());
    await this.notificaciones.guardar(notificacion);

    const { tipoOrigen, idOrigen } = notificacion.datos;
    const accion = ACCION_POR_ORIGEN[tipoOrigen];
    const accesible = accion !== null && contexto.tienePermiso(accion) && (await this.origenes.esAccesiblePor(usuarioId, tipoOrigen, idOrigen));

    return { notificacion: notificacion.toModel(), accesible };
  }
}
