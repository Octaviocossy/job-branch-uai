import { Inject, Injectable } from "@nestjs/common";
import type { Feedback } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";

@Injectable()
export class GetFeedbackUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(GetFeedbackUseCase.name);
  }

  /** Null when the caller does not work on the branch, or the Hito has no Feedback. */
  execute(branchId: string, hitoId: string, userId: string): Promise<Feedback | null> {
    this.logger.debug(`Reading feedback branchId=${branchId} hitoId=${hitoId} userId=${userId}`);
    return this.branchRepository.findFeedback(branchId, hitoId, userId);
  }
}
