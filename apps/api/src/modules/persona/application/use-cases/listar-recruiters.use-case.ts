import { Inject, Injectable } from "@nestjs/common";
import type { Recruiters } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { PERSONA_REPOSITORY, type PersonaRepository } from "../../domain/persona.repository";

/** Who a branch can be assigned to. */
@Injectable()
export class ListarRecruitersUseCase {
  constructor(
    @Inject(PERSONA_REPOSITORY) private readonly personaRepository: PersonaRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarRecruitersUseCase.name);
  }

  async execute(): Promise<Recruiters> {
    this.logger.debug("Listing Recruiters");

    return { items: await this.personaRepository.listarRecruiters() };
  }
}
