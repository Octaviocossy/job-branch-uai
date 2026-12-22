import { Inject, Injectable } from "@nestjs/common";
import type { PlantillaResumen } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CATALOGO_PLANTILLAS, type CatalogoPlantillas } from "../../domain/catalogo-plantillas.repository";

@Injectable()
export class ListarPlantillasUseCase {
  constructor(
    @Inject(CATALOGO_PLANTILLAS) private readonly catalogo: CatalogoPlantillas,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarPlantillasUseCase.name);
  }

  async execute(): Promise<PlantillaResumen[]> {
    const plantillas = await this.catalogo.listar();
    this.logger.debug(`Listed plantillas count=${plantillas.length}`);

    return plantillas.map((plantilla) => plantilla.toResumen());
  }
}
