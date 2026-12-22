import { Inject, Injectable } from "@nestjs/common";
import type { Evaluacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";

/** Those of the branches the caller is a party to: a Postulante's own, or those a Recruiter is responsible for. */
@Injectable()
export class ListarEvaluacionesUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarEvaluacionesUseCase.name);
  }

  async execute(lectorId: string, ramaId?: string): Promise<Evaluacion[]> {
    const halladas = await this.evaluaciones.listar(lectorId, ramaId);
    this.logger.debug(`Listed evaluaciones count=${halladas.length}`);

    return halladas.map(({ evaluacion, rama }) => evaluacion.toModel(rama, lectorId));
  }
}
