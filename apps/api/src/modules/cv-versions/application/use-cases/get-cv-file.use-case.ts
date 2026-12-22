import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CV_VERSION_REPOSITORY, type CvFile, type CvVersionRepository } from "../../domain/cv-version.repository";

@Injectable()
export class GetCvFileUseCase {
  constructor(
    @Inject(CV_VERSION_REPOSITORY) private readonly cvVersionRepository: CvVersionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(GetCvFileUseCase.name);
  }

  /** The owner's file; null when the version is not theirs or has none. */
  async execute(usuarioId: string, id: string): Promise<CvFile | null> {
    this.logger.debug(`Reading the file of cvVersionId=${id}`);
    const file = await this.cvVersionRepository.findFile(id, usuarioId);

    this.logger.log(`CV file of id=${id} ${file ? "read" : "not found"}`);

    return file;
  }
}
