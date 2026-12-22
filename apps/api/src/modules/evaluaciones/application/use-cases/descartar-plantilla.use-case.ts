import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";
import { PlantillaNoEncontradaError } from "../../domain/errors/evaluaciones.errors";

@Injectable()
export class DescartarPlantillaUseCase {
  constructor(
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(DescartarPlantillaUseCase.name);
  }

  async execute(id: string): Promise<void> {
    if (!(await this.catalogo.descartar(id, (plantilla) => plantilla.descartar()))) {
      throw new PlantillaNoEncontradaError();
    }

    this.logger.log(`Draft plantilla discarded id=${id}`);
  }
}
