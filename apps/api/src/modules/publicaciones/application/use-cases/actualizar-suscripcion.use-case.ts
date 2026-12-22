import { Inject, Injectable } from "@nestjs/common";
import type { GuardarSuscripcionInput, Suscripcion as SuscripcionModel } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { SUSCRIPCION_REPOSITORY, type SuscripcionRepository } from "../../domain/suscripcion.repository";
import { buscarSuscripcion } from "../buscar-suscripcion";

@Injectable()
export class ActualizarSuscripcionUseCase {
  constructor(
    @Inject(SUSCRIPCION_REPOSITORY) private readonly suscripciones: SuscripcionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ActualizarSuscripcionUseCase.name);
  }

  async execute(id: string, usuarioId: string, input: GuardarSuscripcionInput): Promise<SuscripcionModel> {
    const editada = await this.suscripciones.modificar(usuarioId, (existentes) => {
      const suscripcion = buscarSuscripcion(existentes, id);
      suscripcion.editar(input, existentes);

      return suscripcion;
    });
    this.logger.log(`Suscripcion updated id=${id}`);

    return editada.toModel();
  }
}
