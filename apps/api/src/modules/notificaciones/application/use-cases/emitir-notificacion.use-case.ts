import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { Notificacion, type NuevaNotificacion } from "../../domain/notificacion";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";
import { PREFERENCIA_REPOSITORY, type PreferenciaRepository } from "../../domain/preferencia.repository";
import { resolverPreferencias } from "../../domain/preferencias";
import { ServicioNotificaciones } from "../servicio-notificaciones";

/** `omitida`: the recipient does not want that tipo. `duplicada`: the same event had already notified them. */
export type ResultadoEmision = "emitida" | "duplicada" | "omitida";

@Injectable()
export class EmitirNotificacionUseCase {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    @Inject(PREFERENCIA_REPOSITORY) private readonly preferencias: PreferenciaRepository,
    private readonly servicio: ServicioNotificaciones,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EmitirNotificacionUseCase.name);
  }

  async execute(datos: NuevaNotificacion): Promise<ResultadoEmision> {
    const { usuarioId, tipo } = datos;
    const rol = await this.preferencias.buscarRol(usuarioId);
    const preferencia = rol && resolverPreferencias(rol, await this.preferencias.listar(usuarioId)).find((candidata) => candidata.tipo === tipo);

    if (!preferencia?.habilitada) {
      this.logger.debug(`Notificacion skipped by preference tipo=${tipo} usuario=${usuarioId}`);
      return "omitida";
    }

    const notificacion = Notificacion.emitir(datos);

    if (!(await this.notificaciones.agregar(notificacion))) {
      this.logger.debug(`Notificacion already emitted tipo=${tipo} evento=${datos.claveEvento}`);
      return "duplicada";
    }

    await this.servicio.despachar(notificacion, preferencia);
    this.logger.log(`Notificacion emitted id=${notificacion.datos.id} tipo=${tipo}`);

    return "emitida";
  }
}
