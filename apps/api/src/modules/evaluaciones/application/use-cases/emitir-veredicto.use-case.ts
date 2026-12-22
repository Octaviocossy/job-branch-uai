import { Inject, Injectable } from "@nestjs/common";
import type { Evaluacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { comoResponsable } from "../correccion";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** RF24: the responsible Recruiter closes the correction with a verdict, which nothing changes afterwards. */
@Injectable()
export class EmitirVeredictoUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EmitirVeredictoUseCase.name);
  }

  async execute(recruiterId: string, id: string): Promise<Evaluacion> {
    const { evaluacion, rama } = await comoResponsable(this.evaluaciones, this.ponerAlDia, recruiterId, id, (actual, _rama, ahora) => actual.emitirVeredicto(ahora, recruiterId));
    this.logger.log(`Verdict issued on evaluacion id=${id}`);

    return evaluacion.toModel(rama, recruiterId);
  }
}
