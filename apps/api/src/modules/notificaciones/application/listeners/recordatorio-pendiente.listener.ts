import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { usuarioQueGestiona } from "../../../branches/domain/quien-gestiona";
import { RECORDATORIO_PENDIENTE_EVENT, type RecordatorioPendienteEvent } from "../../../followup/domain/events/recordatorio-pendiente.event";
import { ORIGEN_NOTIFICACION_REPOSITORY, type OrigenNotificacionRepository } from "../../domain/origen-notificacion.repository";
import { notificarRama } from "../notificar-rama";
import { EmitirNotificacionUseCase } from "../use-cases/emitir-notificacion.use-case";

/** The event repeats every day; keying it by the last update makes it one notification per inactivity period. */
@Injectable()
export class RecordatorioPendienteListener {
  constructor(
    @Inject(ORIGEN_NOTIFICACION_REPOSITORY) private readonly origenes: OrigenNotificacionRepository,
    private readonly emitir: EmitirNotificacionUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(RecordatorioPendienteListener.name);
  }

  @OnEvent(RECORDATORIO_PENDIENTE_EVENT)
  async handle({ ramaId, usuarioId, recruiterUsuarioId, lastUpdated, diasInactividad }: RecordatorioPendienteEvent): Promise<void> {
    try {
      await notificarRama(this.origenes, this.emitir, {
        ramaId,
        tipo: "RECORDATORIO_SEGUIMIENTO",
        tipoOrigen: "Rama",
        claveEvento: `${ramaId}:${lastUpdated}`,
        destinatarios: [usuarioQueGestiona({ usuarioId, recruiterUsuarioId })],
        redactar: ({ puesto, empresa }) => ({ titulo: `Seguimiento pendiente: ${puesto}`, mensaje: `La postulación a ${empresa} lleva ${diasInactividad} días sin novedades.` }),
      });
    } catch (error) {
      this.logger.error(`Failed to notify the reminder of branch id=${ramaId}`, error);
    }
  }
}
