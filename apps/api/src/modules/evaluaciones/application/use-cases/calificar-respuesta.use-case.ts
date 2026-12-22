import { Inject, Injectable } from "@nestjs/common";
import type { CalificarRespuestaInput, Correccion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { comoResponsable, correccionDe } from "../correccion";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** RF24: the responsible Recruiter scores one answered code item. It stays a draft until the verdict. */
@Injectable()
export class CalificarRespuestaUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(CalificarRespuestaUseCase.name);
  }

  async execute(recruiterId: string, id: string, respuestaId: string, input: CalificarRespuestaInput): Promise<Correccion> {
    const hallada = await comoResponsable(this.evaluaciones, this.ponerAlDia, recruiterId, id, (actual, _rama, ahora) =>
      actual.calificar(respuestaId, { ...input, evaluadorId: recruiterId }, ahora),
    );
    this.logger.log(`Scored an answer of evaluacion id=${id} respuesta=${respuestaId}`);

    return correccionDe(this.evaluaciones, hallada, recruiterId);
  }
}
