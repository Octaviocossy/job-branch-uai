import { Inject, Injectable } from "@nestjs/common";
import type { GuardarSuscripcionInput, Suscripcion as SuscripcionModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { Suscripcion } from "../../domain/suscripcion";
import { SUSCRIPCION_REPOSITORY, type SuscripcionRepository } from "../../domain/suscripcion.repository";

@Injectable()
export class CrearSuscripcionUseCase {
  constructor(
    @Inject(SUSCRIPCION_REPOSITORY) private readonly suscripciones: SuscripcionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(CrearSuscripcionUseCase.name);
  }

  async execute(usuarioId: string, input: GuardarSuscripcionInput): Promise<SuscripcionModel> {
    const suscripcion = await this.suscripciones.modificar(usuarioId, (existentes) => Suscripcion.crear(usuarioId, input, existentes));
    this.logger.log(`Suscripcion created id=${suscripcion.id}`);

    return suscripcion.toModel();
  }
}
