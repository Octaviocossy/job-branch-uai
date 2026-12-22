import { Inject, Injectable } from "@nestjs/common";
import type { Evaluacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { comoPostulante } from "../rendicion";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** The Postulante delivers the attempt, which is corrected at once as far as it corrects itself (RF24). */
@Injectable()
export class EntregarEvaluacionUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EntregarEvaluacionUseCase.name);
  }

  async execute(postulanteId: string, id: string): Promise<Evaluacion> {
    const { evaluacion, rama } = await comoPostulante(this.evaluaciones, this.ponerAlDia, postulanteId, id, (actual, _rama, ahora) => actual.entregar(ahora, postulanteId));
    this.logger.log(`Evaluacion delivered id=${id}`);

    return evaluacion.toModel(rama, postulanteId);
  }
}
