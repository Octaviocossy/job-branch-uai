import { Inject, Injectable } from "@nestjs/common";
import type { Evaluacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { comoPostulante } from "../rendicion";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** RF23, CU-23: the Postulante starts the only attempt, and the server's clock with it. */
@Injectable()
export class IniciarEvaluacionUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(IniciarEvaluacionUseCase.name);
  }

  async execute(postulanteId: string, id: string): Promise<Evaluacion> {
    const { evaluacion, rama } = await comoPostulante(this.evaluaciones, this.ponerAlDia, postulanteId, id, (actual, _rama, ahora) => actual.iniciar(ahora));
    this.logger.log(`Evaluacion started id=${id}`);

    return evaluacion.toModel(rama, postulanteId);
  }
}
