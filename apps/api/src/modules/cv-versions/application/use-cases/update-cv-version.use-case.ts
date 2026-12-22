import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { CvVersion, UpdateCvVersionInput } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { tocaCamposCongelados } from "../../domain/campos-congelados";
import { CV_VERSION_REPOSITORY, type CvVersionRepository } from "../../domain/cv-version.repository";
import { cvEnUso } from "../cv-en-uso";

@Injectable()
export class UpdateCvVersionUseCase {
  constructor(
    @Inject(CV_VERSION_REPOSITORY) private readonly cvVersionRepository: CvVersionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(UpdateCvVersionUseCase.name);
  }

  async execute(usuarioId: string, id: string, input: UpdateCvVersionInput): Promise<CvVersion> {
    const existing = await this.cvVersionRepository.findById(id, usuarioId);

    if (!existing) {
      throw new NotFoundException(`CV version ${id} not found`);
    }

    if (existing.estado === "archivado") {
      throw new BadRequestException("An archived CV version cannot be edited");
    }

    const rendimiento = await this.cvVersionRepository.computeRendimiento(id);

    // Its branches read the name and the cover letter live; no branch shows the focus or the tags.
    if (rendimiento.applications > 0 && tocaCamposCongelados(input)) {
      throw cvEnUso();
    }

    this.logger.debug(`Updating cvVersionId=${id} fields=${Object.keys(input).join(",")}`);
    const updated = await this.cvVersionRepository.update(id, usuarioId, input);

    // An Application opened since the check above.
    if (!updated) {
      throw cvEnUso();
    }

    this.logger.log(`CV version updated id=${id}`);

    return { ...updated, rendimiento };
  }
}
