import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CvVersion } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CV_VERSION_REPOSITORY, type CvVersionRepository } from "../../domain/cv-version.repository";

@Injectable()
export class UnarchiveCvVersionUseCase {
  constructor(
    @Inject(CV_VERSION_REPOSITORY) private readonly cvVersionRepository: CvVersionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(UnarchiveCvVersionUseCase.name);
  }

  async execute(usuarioId: string, id: string): Promise<CvVersion> {
    const existing = await this.cvVersionRepository.findById(id, usuarioId);

    if (!existing) {
      throw new NotFoundException(`CV version ${id} not found`);
    }

    // §7.1: `archivado → disponible`, never back to being the Output Profile by itself.
    if (existing.estado !== "archivado") {
      throw new BadRequestException("Only an archived CV version can be unarchived");
    }

    this.logger.debug(`Unarchiving cvVersionId=${id}`);
    const updated = await this.cvVersionRepository.unarchive(id, usuarioId);
    const rendimiento = await this.cvVersionRepository.computeRendimiento(id);

    this.logger.log(`CV version unarchived id=${id}`);

    return { ...updated, rendimiento };
  }
}
