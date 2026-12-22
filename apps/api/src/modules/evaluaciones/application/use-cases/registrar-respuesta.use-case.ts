import { Inject, Injectable } from "@nestjs/common";
import type { RespuestaGuardada } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";
import { comoPostulante } from "../rendicion";
import { PonerAlDiaUseCase } from "./poner-al-dia.use-case";

/** Saves one answer as it is entered (RF23), and tells how much time is left. */
@Injectable()
export class RegistrarRespuestaUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    private readonly ponerAlDia: PonerAlDiaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(RegistrarRespuestaUseCase.name);
  }

  async execute(postulanteId: string, id: string, preguntaId: string, contenido: string): Promise<RespuestaGuardada> {
    let fechaRespuesta = new Date();
    const { evaluacion } = await comoPostulante(this.evaluaciones, this.ponerAlDia, postulanteId, id, (actual, _rama, ahora) => {
      actual.registrarRespuesta(preguntaId, contenido, ahora);
      fechaRespuesta = ahora;
    });
    this.logger.debug(`Saved an answer of evaluacion id=${id} pregunta=${preguntaId}`);

    return { fechaRespuesta: fechaRespuesta.toISOString(), segundosRestantes: evaluacion.tiempoRestante(new Date()) };
  }
}
