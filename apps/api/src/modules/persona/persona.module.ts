import { Module } from "@nestjs/common";
import { ActualizarMisDatosUseCase } from "./application/use-cases/actualizar-mis-datos.use-case";
import { CreatePersonaUseCase } from "./application/use-cases/create-persona.use-case";
import { ListarPostulantesUseCase } from "./application/use-cases/listar-postulantes.use-case";
import { ListarRecruitersUseCase } from "./application/use-cases/listar-recruiters.use-case";
import { VerMisDatosUseCase } from "./application/use-cases/ver-mis-datos.use-case";
import { PERSONA_REPOSITORY } from "./domain/persona.repository";
import { DrizzlePersonaRepository } from "./infrastructure/drizzle-persona.repository";
import { PersonasController } from "./presentation/personas.controller";
import { PostulantesController } from "./presentation/postulantes.controller";
import { RecruitersController } from "./presentation/recruiters.controller";

@Module({
  controllers: [PostulantesController, RecruitersController, PersonasController],
  providers: [
    CreatePersonaUseCase,
    ListarPostulantesUseCase,
    ListarRecruitersUseCase,
    VerMisDatosUseCase,
    ActualizarMisDatosUseCase,
    { provide: PERSONA_REPOSITORY, useClass: DrizzlePersonaRepository },
  ],
  exports: [PERSONA_REPOSITORY, CreatePersonaUseCase],
})
export class PersonaModule {}
