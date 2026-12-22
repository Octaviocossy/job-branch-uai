import { Module } from "@nestjs/common";
import { ActualizarPlantillaUseCase } from "./application/use-cases/actualizar-plantilla.use-case";
import { ArchivarPlantillaUseCase } from "./application/use-cases/archivar-plantilla.use-case";
import { CrearPlantillaUseCase } from "./application/use-cases/crear-plantilla.use-case";
import { DerivarPlantillaUseCase } from "./application/use-cases/derivar-plantilla.use-case";
import { DescartarPlantillaUseCase } from "./application/use-cases/descartar-plantilla.use-case";
import { ListarPlantillasUseCase } from "./application/use-cases/listar-plantillas.use-case";
import { PublicarPlantillaUseCase } from "./application/use-cases/publicar-plantilla.use-case";
import { VerPlantillaUseCase } from "./application/use-cases/ver-plantilla.use-case";
import { CATALOGO_PLANTILLAS } from "./domain/catalogo-plantillas.repository";
import { DrizzleCatalogoPlantillas } from "./infrastructure/drizzle-catalogo-plantillas.repository";
import { PlantillasController } from "./presentation/plantillas.controller";

@Module({
  controllers: [PlantillasController],
  providers: [
    ListarPlantillasUseCase,
    VerPlantillaUseCase,
    CrearPlantillaUseCase,
    ActualizarPlantillaUseCase,
    PublicarPlantillaUseCase,
    DerivarPlantillaUseCase,
    ArchivarPlantillaUseCase,
    DescartarPlantillaUseCase,
    { provide: CATALOGO_PLANTILLAS, useClass: DrizzleCatalogoPlantillas },
  ],
})
export class EvaluacionesModule {}
