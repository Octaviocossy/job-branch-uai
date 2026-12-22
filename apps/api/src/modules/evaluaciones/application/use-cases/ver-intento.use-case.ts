import { Inject, Injectable } from "@nestjs/common";
import type { Intento } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { TransicionEvaluacionInvalidaError } from "../../domain/errors/evaluaciones.errors";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { comoPostulante } from "../rendicion";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** The attempt in progress, to take it or to resume it. There is none before it starts or after it is delivered. */
@Injectable()
export class VerIntentoUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerIntentoUseCase.name);
  }

  async execute(postulanteId: string, id: string): Promise<Intento> {
    const { evaluacion, rama } = await comoPostulante(this.evaluaciones, this.ponerAlDia, postulanteId, id);

    if (evaluacion.estado !== "EnCurso") {
      throw new TransicionEvaluacionInvalidaError(evaluacion.estado, "rendir");
    }

    this.logger.debug(`Read the attempt of evaluacion id=${id}`);

    return evaluacion.toIntento(rama, new Date());
  }
}
