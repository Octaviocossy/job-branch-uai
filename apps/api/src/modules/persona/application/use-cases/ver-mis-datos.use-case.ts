import { Inject, Injectable } from "@nestjs/common";
import type { MisDatos } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { PERSONA_REPOSITORY, type PersonaRepository } from "../../domain/persona.repository";

/** A Recruiter's own contact details; null when the Usuario is not a Recruiter. */
@Injectable()
export class VerMisDatosUseCase {
  constructor(
    @Inject(PERSONA_REPOSITORY) private readonly personaRepository: PersonaRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerMisDatosUseCase.name);
  }

  execute(usuarioId: string): Promise<MisDatos | null> {
    this.logger.debug(`Reading own contact details usuarioId=${usuarioId}`);

    return this.personaRepository.buscarRecruiter(usuarioId);
  }
}
