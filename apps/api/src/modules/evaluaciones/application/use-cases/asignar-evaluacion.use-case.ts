import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { type AsignarEvaluacionInput, type Evaluacion, TERMINAL_STATUSES } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { EvaluacionVigenteError, ProcesoCerradoError, RamaNoEncontradaError } from "../../domain/errors/evaluaciones.errors";
import { EvaluacionTecnica } from "../../domain/evaluacion-tecnica";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { EVALUACION_ASIGNADA_EVENT, type EvaluacionAsignadaEvent } from "../../domain/events/evaluacion-asignada.event";

/** RF22, CU-22: the responsible Recruiter of an open branch assigns it an active template with a deadline. */
@Injectable()
export class AsignarEvaluacionUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly eventEmitter: EventEmitter2,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(AsignarEvaluacionUseCase.name);
  }

  async execute(recruiterId: string, { ramaId, plantillaId, fechaLimite }: AsignarEvaluacionInput): Promise<Evaluacion> {
    const limite = new Date(fechaLimite);
    const asignada = await this.evaluaciones.agregar(ramaId, plantillaId, (rama, plantilla, existentes) => {
      if (rama.recruiterUsuarioId !== recruiterId) {
        throw new RamaNoEncontradaError();
      }

      if (rama.archivada || TERMINAL_STATUSES.includes(rama.status)) {
        throw new ProcesoCerradoError();
      }

      if (existentes.some((existente) => existente.datos.plantilla.id === plantilla.id && existente.esVigente())) {
        throw new EvaluacionVigenteError();
      }

      return EvaluacionTecnica.asignar({ ramaId, plantilla, recruiterUsuarioId: recruiterId, fechaLimite: limite }, new Date());
    });

    if (!asignada) {
      throw new RamaNoEncontradaError();
    }

    const { evaluacion, rama } = asignada;
    const event: EvaluacionAsignadaEvent = {
      evaluacionId: evaluacion.id,
      ramaId,
      usuarioId: rama.usuarioId,
      titulo: evaluacion.datos.plantilla.datos.titulo,
      fechaLimite: limite,
    };
    this.eventEmitter.emit(EVALUACION_ASIGNADA_EVENT, event);
    this.logger.log(`Evaluacion assigned id=${evaluacion.id} rama=${ramaId} plantilla=${plantillaId}`);

    return evaluacion.toModel(rama, recruiterId);
  }
}
