import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";

/** Cancels the evaluations that a branch's closing cancels (invariant 32); each one decides from its branch. */
@Injectable()
export class CerrarEvaluacionesDeRamaUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(CerrarEvaluacionesDeRamaUseCase.name);
  }

  async execute(ramaId: string): Promise<void> {
    const deLaRama = await this.evaluaciones.buscarPorRama(ramaId);

    for (const { id } of deLaRama) {
      await this.evaluaciones.modificar(id, (evaluacion, rama) => evaluacion.cerrarConRama(rama));
    }

    this.logger.debug(`Checked the evaluaciones of closed rama=${ramaId} count=${deLaRama.length}`);
  }
}
