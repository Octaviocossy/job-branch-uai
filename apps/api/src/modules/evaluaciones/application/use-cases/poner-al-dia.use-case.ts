import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { EvaluacionEstado } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import type { EvaluacionTecnica } from "../../domain/evaluacion-tecnica";
import { type EvaluacionConRama, type RamaDeEvaluacion, REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { EVALUACION_CORREGIDA_EVENT, type EvaluacionCorregidaEvent } from "../../domain/events/evaluacion-corregida.event";
import { EVALUACION_POR_CORREGIR_EVENT, type EvaluacionPorCorregirEvent } from "../../domain/events/evaluacion-por-corregir.event";
import { EVALUACION_VENCIDA_EVENT, type EvaluacionVencidaEvent } from "../../domain/events/evaluacion-vencida.event";

/** Something a party does to an evaluation. */
export type OperacionDeEvaluacion = (evaluacion: EvaluacionTecnica, rama: RamaDeEvaluacion, ahora: Date) => void;

export interface EvaluacionAlDia extends EvaluacionConRama {
  /** False when the branch or the clock changed the evaluation first, so the operation was not run. */
  aplicada: boolean;
}

/**
 * Applies to one evaluation what its branch and the clock have decided since it was last written (RF23), then the
 * operation asked for, if they left it as it was. What changed is announced once, after it is stored.
 */
@Injectable()
export class PonerAlDiaUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly eventEmitter: EventEmitter2,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(PonerAlDiaUseCase.name);
  }

  async execute(id: string, operacion?: OperacionDeEvaluacion): Promise<EvaluacionAlDia | null> {
    let antes: EvaluacionEstado | undefined;
    let aplicada = false;
    const hallada = await this.evaluaciones.modificar(id, (evaluacion, rama) => {
      antes = evaluacion.estado;
      // Read once the lock is held: waiting for it may have taken the evaluation past its deadline.
      const ahora = new Date();
      evaluacion.ponerAlDia(rama, ahora);
      // Nothing may be thrown once that changed something: it would roll back a delivery that already happened.
      aplicada = evaluacion.estado === antes;

      if (aplicada) {
        operacion?.(evaluacion, rama, ahora);
      }
    });

    if (!hallada) {
      return null;
    }

    if (hallada.evaluacion.estado !== antes) {
      this.anunciar(hallada);
    }

    return { ...hallada, aplicada };
  }

  private anunciar({ evaluacion, rama }: EvaluacionConRama): void {
    const { id: evaluacionId, plantilla, puntajeObtenido, puntajeMaximo, aprobada } = evaluacion.datos;
    const comun = { evaluacionId, ramaId: rama.id, recruiterUsuarioId: rama.recruiterUsuarioId, postulante: rama.postulante, titulo: plantilla.datos.titulo };

    if (evaluacion.estado === "Vencida") {
      this.eventEmitter.emit(EVALUACION_VENCIDA_EVENT, comun satisfies EvaluacionVencidaEvent);
      this.logger.log(`Evaluacion expired id=${evaluacionId} rama=${rama.id}`);
    } else if (evaluacion.estado === "PendienteRevision") {
      this.eventEmitter.emit(EVALUACION_POR_CORREGIR_EVENT, { ...comun, puesto: rama.puesto } satisfies EvaluacionPorCorregirEvent);
      this.logger.log(`Evaluacion delivered for review id=${evaluacionId} rama=${rama.id}`);
    } else if (evaluacion.estado === "Corregida") {
      const event: EvaluacionCorregidaEvent = {
        ...comun,
        usuarioId: rama.usuarioId,
        evaluadorId: evaluacion.evaluadorId,
        puesto: rama.puesto,
        // A verdict sets both.
        aprobada: aprobada as boolean,
        puntajeObtenido: puntajeObtenido as number,
        puntajeMaximo,
      };
      this.eventEmitter.emit(EVALUACION_CORREGIDA_EVENT, event);
      this.logger.log(`Evaluacion corrected id=${evaluacionId} rama=${rama.id}`);
    }
  }
}
