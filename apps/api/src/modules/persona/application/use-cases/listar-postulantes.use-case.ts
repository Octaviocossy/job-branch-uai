import { Inject, Injectable } from "@nestjs/common";
import type { PostulantesConPerfil } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { PERSONA_REPOSITORY, type PersonaRepository } from "../../domain/persona.repository";

/** The candidates a Recruiter can open a branch for. */
@Injectable()
export class ListarPostulantesUseCase {
  constructor(
    @Inject(PERSONA_REPOSITORY) private readonly personaRepository: PersonaRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarPostulantesUseCase.name);
  }

  async execute(): Promise<PostulantesConPerfil> {
    this.logger.debug("Listing Postulantes with an Output Profile");

    return { items: await this.personaRepository.listarPostulantesConPerfil() };
  }
}
