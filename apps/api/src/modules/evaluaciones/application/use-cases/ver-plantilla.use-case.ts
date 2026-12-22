import { Inject, Injectable } from "@nestjs/common";
import type { PlantillaTest as PlantillaTestModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";
import { PlantillaNoEncontradaError } from "../../domain/errors/evaluaciones.errors";

@Injectable()
export class VerPlantillaUseCase {
  constructor(
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerPlantillaUseCase.name);
  }

  async execute(id: string): Promise<PlantillaTestModel> {
    this.logger.debug(`Reading plantilla id=${id}`);
    const plantilla = await this.catalogo.buscarPorId(id);

    if (!plantilla) {
      throw new PlantillaNoEncontradaError();
    }

    return plantilla.toModel();
  }
}
