import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { MENSAJE_ENVIADO_EVENT, type MensajeEnviadoEvent } from "../../../chat/domain/events/mensaje-enviado.event";
import { ORIGEN_NOTIFICACION_REPOSITORY, type OrigenNotificacionRepository } from "../../domain/origen-notificacion.repository";
import { notificarRama } from "../notificar-rama";
import { EmitirNotificacionUseCase } from "../use-cases/emitir-notificacion.use-case";

@Injectable()
export class MensajeEnviadoListener {
  constructor(
    @Inject(ORIGEN_NOTIFICACION_REPOSITORY) private readonly origenes: OrigenNotificacionRepository,
    private readonly emitir: EmitirNotificacionUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(MensajeEnviadoListener.name);
  }

  @OnEvent(MENSAJE_ENVIADO_EVENT)
  async handle({ mensajeId, ramaId, destinatarioId }: MensajeEnviadoEvent): Promise<void> {
    try {
      await notificarRama(this.origenes, this.emitir, {
        ramaId,
        tipo: "MENSAJE_RECIBIDO",
        tipoOrigen: "Chat",
        claveEvento: mensajeId,
        destinatarios: [destinatarioId],
        redactar: ({ puesto, empresa }) => ({ titulo: `Mensaje nuevo: ${puesto}`, mensaje: `Tenés un mensaje nuevo en la postulación a ${empresa}.` }),
      });
    } catch (error) {
      this.logger.error(`Failed to notify mensaje id=${mensajeId}`, error);
    }
  }
}
