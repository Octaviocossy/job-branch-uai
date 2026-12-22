import { Inject, Injectable } from "@nestjs/common";
import type { Evaluacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { EvaluacionNoEncontradaError } from "../../domain/errors/evaluaciones.errors";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** One evaluation, for a party of its branch, brought up to date on the way. To anyone else it does not exist. */
@Injectable()
export class VerEvaluacionUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerEvaluacionUseCase.name);
  }

  async execute(lectorId: string, id: string): Promise<Evaluacion> {
    const hallada = await this.evaluaciones.buscarPorId(id);

    if (!hallada || (hallada.rama.usuarioId !== lectorId && hallada.rama.recruiterUsuarioId !== lectorId)) {
      throw new EvaluacionNoEncontradaError();
    }

    const alDia = await this.ponerAlDia.execute(id);

    if (!alDia) {
      throw new EvaluacionNoEncontradaError();
    }

    this.logger.debug(`Read evaluacion id=${id}`);

    return alDia.evaluacion.toModel(alDia.rama, lectorId);
  }
}
