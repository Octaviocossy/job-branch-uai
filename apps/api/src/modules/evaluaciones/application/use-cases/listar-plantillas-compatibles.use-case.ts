import { Inject, Injectable } from "@nestjs/common";
import type { PlantillaResumen } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";
import { RamaNoEncontradaError } from "../../domain/errors/evaluaciones.errors";
import { REPOSITORIO_EVALUACIONES, type RepositorioEvaluaciones } from "../../domain/evaluaciones.repository";

/** The templates offered for a branch: the active ones that share a technology with its Vacante. */
@Injectable()
export class ListarPlantillasCompatiblesUseCase {
  constructor(
    @Inject(REPOSITORIO_EVALUACIONES) private readonly evaluaciones: RepositorioEvaluaciones,
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarPlantillasCompatiblesUseCase.name);
  }

  async execute(recruiterId: string, ramaId: string): Promise<PlantillaResumen[]> {
    const tecnologias = await this.evaluaciones.tecnologiasDeRama(ramaId, recruiterId);

    if (!tecnologias) {
      throw new RamaNoEncontradaError();
    }

    const plantillas = await this.catalogo.buscarPorTecnologia(tecnologias);
    this.logger.debug(`Listed compatible plantillas rama=${ramaId} count=${plantillas.length}`);

    return plantillas.map((plantilla) => plantilla.toResumen());
  }
}
