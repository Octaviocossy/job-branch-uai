import { Inject, Injectable } from "@nestjs/common";
import type { PlantillaTest as PlantillaTestModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";
import { PlantillaNoEncontradaError } from "../../domain/errors/evaluaciones.errors";

@Injectable()
export class ArchivarPlantillaUseCase {
  constructor(
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ArchivarPlantillaUseCase.name);
  }

  async execute(id: string): Promise<PlantillaTestModel> {
    const plantilla = await this.catalogo.modificar(id, (actual) => actual.archivar());

    if (!plantilla) {
      throw new PlantillaNoEncontradaError();
    }

    this.logger.log(`Plantilla archived id=${id}`);

    return plantilla.toModel();
  }
}
