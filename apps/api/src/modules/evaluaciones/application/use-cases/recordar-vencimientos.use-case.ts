import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { EVALUACION_POR_VENCER_EVENT, type EvaluacionPorVencerEvent } from "../../domain/events/evaluacion-por-vencer.event";

/** Reminds the Postulante, once, of each test they have not started and that expires within a day (RF22). */
@Injectable()
export class RecordarVencimientosUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly eventEmitter: EventEmitter2,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(RecordarVencimientosUseCase.name);
  }

  async execute(): Promise<void> {
    for (const { evaluacion, rama } of await this.evaluaciones.reclamarRecordatorios(new Date())) {
      const { id, plantilla, fechaLimite } = evaluacion.datos;
      const event: EvaluacionPorVencerEvent = { evaluacionId: id, ramaId: rama.id, usuarioId: rama.usuarioId, titulo: plantilla.datos.titulo, fechaLimite };
      this.eventEmitter.emit(EVALUACION_POR_VENCER_EVENT, event);
      this.logger.log(`Reminded the deadline of evaluacion id=${id}`);
    }
  }
}
