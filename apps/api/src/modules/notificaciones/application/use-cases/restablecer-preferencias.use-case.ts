import { Inject, Injectable } from "@nestjs/common";
import type { PersonaTipo, PreferenciaNotificacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { PREFERENCIA_REPOSITORY, type PreferenciaRepository } from "../../domain/preferencia.repository";
import { preferenciasPorDefecto } from "../../domain/preferencias";

@Injectable()
export class RestablecerPreferenciasUseCase {
  constructor(
    @Inject(PREFERENCIA_REPOSITORY) private readonly preferencias: PreferenciaRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(RestablecerPreferenciasUseCase.name);
  }

  async execute(usuarioId: string, rol: PersonaTipo): Promise<PreferenciaNotificacion[]> {
    const porDefecto = preferenciasPorDefecto(rol);
    await this.preferencias.guardar(usuarioId, porDefecto);
    this.logger.log(`Preferences reset usuario=${usuarioId}`);

    return porDefecto;
  }
}
