import { Inject, Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { fechaHoraArgentina } from "../../../../shared/time/fecha-argentina";
import { EVALUACION_ASIGNADA_EVENT, type EvaluacionAsignadaEvent } from "../../../evaluaciones/domain/events/evaluacion-asignada.event";
import { ORIGEN_NOTIFICACION_REPOSITORY, type OrigenNotificacionRepository } from "../../domain/origen-notificacion.repository";
import { notificarRama } from "../notificar-rama";
import { EmitirNotificacionUseCase } from "../use-cases/emitir-notificacion.use-case";

/** What happens to a technical evaluation reaches whoever has to act on it. */
@Injectable()
export class EvaluacionListener {
  constructor(
    @Inject(ORIGEN_NOTIFICACION_REPOSITORY) private readonly origenes: OrigenNotificacionRepository,
    private readonly emitir: EmitirNotificacionUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EvaluacionListener.name);
  }

  @OnEvent(EVALUACION_ASIGNADA_EVENT)
  async handleAsignada({ evaluacionId, ramaId, usuarioId, titulo: test, fechaLimite }: EvaluacionAsignadaEvent): Promise<void> {
    try {
      await notificarRama(this.origenes, this.emitir, {
        ramaId,
        tipo: "EVALUACION_PENDIENTE",
        tipoOrigen: "Evaluacion",
        idOrigen: evaluacionId,
        claveEvento: `${evaluacionId}:asignada`,
        destinatarios: [usuarioId],
        redactar: ({ puesto, empresa }) => ({
          titulo: `Tenés un test para rendir: ${puesto}`,
          mensaje: `${empresa} te asignó "${test}". Tenés tiempo hasta el ${fechaHoraArgentina(fechaLimite)}.`,
        }),
      });
    } catch (error) {
      this.logger.error(`Failed to notify evaluacion id=${evaluacionId}`, error);
    }
  }
}
