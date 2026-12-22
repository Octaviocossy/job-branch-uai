import { Inject, Injectable } from "@nestjs/common";
import type { Application, PostularseInput } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";

/** Applies to a vacancy published in JobBranch: the new Application is shared with the Recruiter who published it. */
@Injectable()
export class PostularseUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(PostularseUseCase.name);
  }

  async execute(vacanteId: string, usuarioId: string, input: PostularseInput): Promise<Application> {
    this.logger.debug(`Applying to vacante id=${vacanteId} userId=${usuarioId}`);
    const branch = await this.branchRepository.crearDesdeVacante(usuarioId, vacanteId, input.cvVersionId);
    this.logger.log(`Branch created from vacante id=${vacanteId} branchId=${branch.id}`);

    return branch;
  }
}
