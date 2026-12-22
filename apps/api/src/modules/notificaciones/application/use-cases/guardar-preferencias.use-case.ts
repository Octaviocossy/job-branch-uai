import { Inject, Injectable } from "@nestjs/common";
import type { GuardarPreferenciasInput, PersonaTipo, PreferenciaNotificacion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { PREFERENCIA_REPOSITORY, type PreferenciaRepository } from "../../domain/preferencia.repository";
import { aplicarCambios, resolverPreferencias } from "../../domain/preferencias";

@Injectable()
export class GuardarPreferenciasUseCase {
  constructor(
    @Inject(PREFERENCIA_REPOSITORY) private readonly preferencias: PreferenciaRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(GuardarPreferenciasUseCase.name);
  }

  async execute(usuarioId: string, rol: PersonaTipo, cambios: GuardarPreferenciasInput): Promise<PreferenciaNotificacion[]> {
    const actuales = resolverPreferencias(rol, await this.preferencias.listar(usuarioId));
    const nuevas = aplicarCambios(rol, actuales, cambios);
    await this.preferencias.guardar(usuarioId, nuevas);
    this.logger.log(`Preferences saved usuario=${usuarioId}`);

    return nuevas;
  }
}
