import { Inject, Injectable } from "@nestjs/common";
import type { ActualizarMisDatosInput, MisDatos } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { PERSONA_REPOSITORY, type PersonaRepository } from "../../domain/persona.repository";

/** A Recruiter changes their own LinkedIn: `usuarioId` is the caller's, never one taken from the request. */
@Injectable()
export class ActualizarMisDatosUseCase {
  constructor(
    @Inject(PERSONA_REPOSITORY) private readonly personaRepository: PersonaRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ActualizarMisDatosUseCase.name);
  }

  async execute(usuarioId: string, { linkedin }: ActualizarMisDatosInput): Promise<MisDatos | null> {
    this.logger.debug(`Updating own contact details usuarioId=${usuarioId}`);
    const actualizados = await this.personaRepository.actualizarLinkedin(usuarioId, linkedin);

    if (actualizados) {
      this.logger.log(`Contact details updated usuarioId=${usuarioId}`);
    }

    return actualizados;
  }
}
