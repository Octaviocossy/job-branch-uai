import { Inject, Injectable } from "@nestjs/common";
import type { Suscripcion as SuscripcionModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { SUSCRIPCION_REPOSITORY, type SuscripcionRepository } from "../../domain/suscripcion.repository";
import { buscarSuscripcion } from "../buscar-suscripcion";

@Injectable()
export class PausarSuscripcionUseCase {
  constructor(
    @Inject(SUSCRIPCION_REPOSITORY) private readonly suscripciones: SuscripcionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(PausarSuscripcionUseCase.name);
  }

  async execute(id: string, usuarioId: string): Promise<SuscripcionModel> {
    const pausada = await this.suscripciones.modificar(usuarioId, (existentes) => {
      const suscripcion = buscarSuscripcion(existentes, id);
      suscripcion.pausar();

      return suscripcion;
    });
    this.logger.log(`Suscripcion paused id=${id}`);

    return pausada.toModel();
  }
}
