import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { SuscripcionNoEncontradaError } from "../../domain/errors/publicaciones.errors";
import { SUSCRIPCION_REPOSITORY, type SuscripcionRepository } from "../../domain/suscripcion.repository";

@Injectable()
export class EliminarSuscripcionUseCase {
  constructor(
    @Inject(SUSCRIPCION_REPOSITORY) private readonly suscripciones: SuscripcionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(EliminarSuscripcionUseCase.name);
  }

  async execute(id: string, usuarioId: string): Promise<void> {
    if (!(await this.suscripciones.eliminar(id, usuarioId))) {
      throw new SuscripcionNoEncontradaError();
    }

    this.logger.log(`Suscripcion deleted id=${id}`);
  }
}
