import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { type EvaluacionConRama, REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { EVALUACION_VENCIDA_EVENT, type EvaluacionVencidaEvent } from "../../domain/events/evaluacion-vencida.event";

/** Applies to one evaluation what its branch and the clock have decided since it was last written (RF23). */
@Injectable()
export class PonerAlDiaUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly eventEmitter: EventEmitter2,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(PonerAlDiaUseCase.name);
  }

  async execute(id: string): Promise<EvaluacionConRama | null> {
    let vencio = false;
    const hallada = await this.evaluaciones.modificar(id, (evaluacion, rama) => {
      const antes = evaluacion.estado;
      // Read once the lock is held: waiting for it may have taken the evaluation past its deadline.
      evaluacion.ponerAlDia(rama, new Date());
      vencio = antes !== "Vencida" && evaluacion.estado === "Vencida";
    });

    if (hallada && vencio) {
      const { evaluacion, rama } = hallada;
      const event: EvaluacionVencidaEvent = {
        evaluacionId: id,
        ramaId: rama.id,
        recruiterUsuarioId: rama.recruiterUsuarioId,
        postulante: rama.postulante,
        titulo: evaluacion.datos.plantilla.datos.titulo,
      };
      this.eventEmitter.emit(EVALUACION_VENCIDA_EVENT, event);
      this.logger.log(`Evaluacion expired id=${id} rama=${rama.id}`);
    }

    return hallada;
  }
}
