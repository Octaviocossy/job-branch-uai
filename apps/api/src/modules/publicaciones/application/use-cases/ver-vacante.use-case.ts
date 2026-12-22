import { Inject, Injectable } from "@nestjs/common";
import type { VacanteDetalle } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { VacanteNoEncontradaError } from "../../domain/errors/publicaciones.errors";
import { VACANTE_REPOSITORY, type VacanteRepository } from "../../domain/vacante.repository";

@Injectable()
export class VerVacanteUseCase {
  constructor(
    @Inject(VACANTE_REPOSITORY) private readonly vacantes: VacanteRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(VerVacanteUseCase.name);
  }

  async execute(id: string, usuarioId: string): Promise<VacanteDetalle> {
    this.logger.debug(`Viewing vacante id=${id}`);
    const encontrada = await this.vacantes.buscarPorId(id);

    // A draft is visible to its Recruiter alone; to anyone else it does not exist.
    if (!encontrada || (encontrada.vacante.estado === "Borrador" && encontrada.vacante.datos.recruiterUsuarioId !== usuarioId)) {
      throw new VacanteNoEncontradaError();
    }

    const { vacante, recruiterNombre } = encontrada;

    return {
      ...vacante.toModel(),
      empresa: vacante.datos.empresa,
      recruiterNombre,
      admiteRamas: vacante.admiteRamas(),
      ramaPropiaId: await this.vacantes.buscarRamaVigente(id, usuarioId),
    };
  }
}
