import { Inject, Injectable } from "@nestjs/common";
import type { Correccion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { TransicionEvaluacionInvalidaError } from "../../domain/errors/evaluaciones.errors";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { comoResponsable, correccionDe } from "../correccion";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** RF24, CU-24: what the responsible Recruiter corrects, from the delivery on. Once there is a verdict it is only read. */
@Injectable()
export class VerCorreccionUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerCorreccionUseCase.name);
  }

  async execute(recruiterId: string, id: string): Promise<Correccion> {
    const hallada = await comoResponsable(this.evaluaciones, this.ponerAlDia, recruiterId, id);
    const { estado, fechaVeredicto } = hallada.evaluacion.datos;

    // An archived one keeps its verdict, if it reached one; without it, it was cancelled.
    if (estado !== "PendienteRevision" && fechaVeredicto === null) {
      throw new TransicionEvaluacionInvalidaError(estado, "corregir");
    }

    this.logger.debug(`Read the correction of evaluacion id=${id}`);

    return correccionDe(this.evaluaciones, hallada, recruiterId);
  }
}
