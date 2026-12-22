import { Inject, Injectable } from "@nestjs/common";
import type { GuardarPlantillaInput, PlantillaTest as PlantillaTestModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";
import { PlantillaTest } from "../../domain/plantilla-test";
import { datosDesde } from "../datos-plantilla";

@Injectable()
export class CrearPlantillaUseCase {
  constructor(
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(CrearPlantillaUseCase.name);
  }

  async execute(input: GuardarPlantillaInput): Promise<PlantillaTestModel> {
    const plantilla = PlantillaTest.borrador(datosDesde(input));
    await this.catalogo.agregar(plantilla);
    this.logger.log(`Plantilla created id=${plantilla.id}`);

    return plantilla.toModel();
  }
}
