import { Inject, Injectable } from "@nestjs/common";
import type { PlantillaTest as PlantillaTestModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";
import { PlantillaNoEncontradaError } from "../../domain/errors/evaluaciones.errors";

@Injectable()
export class PublicarPlantillaUseCase {
  constructor(
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(PublicarPlantillaUseCase.name);
  }

  /** One active version per template: publishing one archives the one that was active, in the same act. */
  async execute(id: string): Promise<PlantillaTestModel> {
    const plantilla = await this.catalogo.modificar(id, (actual, otras) => {
      actual.publicar(new Date());
      otras.find((otra) => otra.estado === "Activa")?.archivar();
    });

    if (!plantilla) {
      throw new PlantillaNoEncontradaError();
    }

    this.logger.log(`Plantilla published id=${id}`);

    return plantilla.toModel();
  }
}
