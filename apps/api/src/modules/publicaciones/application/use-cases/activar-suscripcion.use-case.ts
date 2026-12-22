import { Inject, Injectable } from "@nestjs/common";
import type { Suscripcion as SuscripcionModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { SUSCRIPCION_REPOSITORY, type SuscripcionRepository } from "../../domain/suscripcion.repository";
import { buscarSuscripcion } from "../buscar-suscripcion";

@Injectable()
export class ActivarSuscripcionUseCase {
  constructor(
    @Inject(SUSCRIPCION_REPOSITORY) private readonly suscripciones: SuscripcionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ActivarSuscripcionUseCase.name);
  }

  async execute(id: string, usuarioId: string): Promise<SuscripcionModel> {
    const activada = await this.suscripciones.modificar(usuarioId, (existentes) => {
      const suscripcion = buscarSuscripcion(existentes, id);
      suscripcion.activar(existentes);

      return suscripcion;
    });
    this.logger.log(`Suscripcion activated id=${id}`);

    return activada.toModel();
  }
}
