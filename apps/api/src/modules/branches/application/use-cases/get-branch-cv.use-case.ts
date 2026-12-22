import { Inject, Injectable } from "@nestjs/common";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { CV_VERSION_REPOSITORY, type CvFile, type CvVersionRepository } from "../../../cv-versions/domain/cv-version.repository";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";

@Injectable()
export class GetBranchCvUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    @Inject(CV_VERSION_REPOSITORY) private readonly cvVersionRepository: CvVersionRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(GetBranchCvUseCase.name);
  }

  /** The CV sent on a branch, for its responsible Recruiter; null for anyone else, or when there is no file. */
  async execute(branchId: string, recruiterId: string): Promise<CvFile | null> {
    this.logger.debug(`Reading the CV of branchId=${branchId} recruiterId=${recruiterId}`);
    const rama = await this.branchRepository.buscarCvDeRama(branchId, recruiterId);

    if (!rama) {
      return null;
    }

    const file = await this.cvVersionRepository.findFile(rama.cvVersionId, rama.postulanteId);

    this.logger.log(`CV of branchId=${branchId} ${file ? "read" : "has no file"}`);

    return file;
  }
}
