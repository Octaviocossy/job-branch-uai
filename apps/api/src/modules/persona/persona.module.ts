import { Module } from "@nestjs/common";
import { CreatePersonaUseCase } from "./application/use-cases/create-persona.use-case";
import { ListarPostulantesUseCase } from "./application/use-cases/listar-postulantes.use-case";
import { PERSONA_REPOSITORY } from "./domain/persona.repository";
import { DrizzlePersonaRepository } from "./infrastructure/drizzle-persona.repository";
import { PostulantesController } from "./presentation/postulantes.controller";

@Module({
  controllers: [PostulantesController],
  providers: [CreatePersonaUseCase, ListarPostulantesUseCase, { provide: PERSONA_REPOSITORY, useClass: DrizzlePersonaRepository }],
  exports: [PERSONA_REPOSITORY, CreatePersonaUseCase],
})
export class PersonaModule {}
