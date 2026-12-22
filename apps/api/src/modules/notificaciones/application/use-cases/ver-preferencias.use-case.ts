import { Inject, Injectable } from "@nestjs/common";
import type { PersonaTipo, PreferenciaNotificacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { PREFERENCIA_REPOSITORY, type PreferenciaRepository } from "../../domain/preferencia.repository";
import { resolverPreferencias } from "../../domain/preferencias";

@Injectable()
export class VerPreferenciasUseCase {
  constructor(
    @Inject(PREFERENCIA_REPOSITORY) private readonly preferencias: PreferenciaRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerPreferenciasUseCase.name);
  }

  async execute(usuarioId: string, rol: PersonaTipo): Promise<PreferenciaNotificacion[]> {
    this.logger.debug(`Viewing preferences usuario=${usuarioId}`);

    return resolverPreferencias(rol, await this.preferencias.listar(usuarioId));
  }
}
