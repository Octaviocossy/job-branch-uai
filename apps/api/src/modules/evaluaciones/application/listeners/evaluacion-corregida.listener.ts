import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { EVALUACION_CORREGIDA_EVENT, type EvaluacionCorregidaEvent } from "../../domain/events/evaluacion-corregida.event";
import { ConsolidarResultadosUseCase } from "../use-cases/consolidar-resultados.use-case";

/** A verdict, with or without a person, feeds the metrics with its result by technology (RF25). */
@Injectable()
export class EvaluacionCorregidaListener {
  constructor(
    private readonly consolidarResultados: ConsolidarResultadosUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EvaluacionCorregidaListener.name);
  }

  @OnEvent(EVALUACION_CORREGIDA_EVENT)
  async handle({ evaluacionId }: EvaluacionCorregidaEvent): Promise<void> {
    try {
      await this.consolidarResultados.execute(evaluacionId);
    } catch (error) {
      this.logger.error(`Failed to consolidate the results of evaluacion id=${evaluacionId}`, error);
    }
  }
}
