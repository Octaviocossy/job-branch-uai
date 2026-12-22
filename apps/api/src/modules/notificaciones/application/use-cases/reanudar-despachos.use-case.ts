import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../../publicaciones/domain/vacante.repository";
import { NOTIFICACION_REPOSITORY, type NotificacionRepository } from "../../domain/notificacion.repository";
import { PREFERENCIA_REPOSITORY, type PreferenciaRepository } from "../../domain/preferencia.repository";
import { resolverPreferencias } from "../../domain/preferencias";
import { ServicioNotificaciones } from "../servicio-notificaciones";
import { NotificarNuevaVacanteUseCase } from "./notificar-nueva-vacante.use-case";

/** A dispatch younger than this may simply still be running. */
const MARGEN_MS = 60_000;

/** Finishes what a crash or a failure cut short: notifications left Pendiente and vacancies not fully announced. */
@Injectable()
export class ReanudarDespachosUseCase {
  constructor(
    @Inject(NOTIFICACION_REPOSITORY) private readonly notificaciones: NotificacionRepository,
    @Inject(PREFERENCIA_REPOSITORY) private readonly preferencias: PreferenciaRepository,
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly servicio: ServicioNotificaciones,
    private readonly notificarNuevaVacante: NotificarNuevaVacanteUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ReanudarDespachosUseCase.name);
  }

  async execute(): Promise<void> {
    for (const notificacion of await this.notificaciones.listarPendientes(new Date(Date.now() - MARGEN_MS))) {
      const { id, usuarioId, tipo } = notificacion.datos;
      const rol = await this.preferencias.buscarRol(usuarioId);
      const preferencia = rol && resolverPreferencias(rol, await this.preferencias.listar(usuarioId)).find((candidata) => candidata.tipo === tipo);

      if (preferencia) {
        await this.servicio.despachar(notificacion, preferencia);
        this.logger.warn(`Resumed the dispatch of notificacion=${id}`);
      }
    }

    for (const vacanteId of await this.vacantes.listarSinNotificar()) {
      await this.notificarNuevaVacante.execute(vacanteId);
    }
  }
}
