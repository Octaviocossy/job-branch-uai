import { Inject, Injectable } from "@nestjs/common";
import type { GuardarPlantillaInput, PlantillaTest as PlantillaTestModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";
import { PlantillaNoEncontradaError } from "../../domain/errors/evaluaciones.errors";
import { datosDesde } from "../datos-plantilla";

@Injectable()
export class ActualizarPlantillaUseCase {
  constructor(
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ActualizarPlantillaUseCase.name);
  }

  async execute(id: string, input: GuardarPlantillaInput): Promise<PlantillaTestModel> {
    const datos = datosDesde(input);
    const plantilla = await this.catalogo.modificar(id, (actual) => actual.editar(datos));

    if (!plantilla) {
      throw new PlantillaNoEncontradaError();
    }

    this.logger.log(`Plantilla updated id=${id}`);

    return plantilla.toModel();
  }
}
