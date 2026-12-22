import { Inject, Injectable } from "@nestjs/common";
import type { PlantillaTest as PlantillaTestModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";
import { PlantillaNoEncontradaError } from "../../domain/errors/evaluaciones.errors";

@Injectable()
export class DerivarPlantillaUseCase {
  constructor(
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(DerivarPlantillaUseCase.name);
  }

  async execute(id: string): Promise<PlantillaTestModel> {
    const nueva = await this.catalogo.derivar(id, (origen, familia) => origen.clonarVersion(familia.map((version) => version.datos.version)));

    if (!nueva) {
      throw new PlantillaNoEncontradaError();
    }

    this.logger.log(`Plantilla derived id=${nueva.id} from=${id}`);

    return nueva.toModel();
  }
}
