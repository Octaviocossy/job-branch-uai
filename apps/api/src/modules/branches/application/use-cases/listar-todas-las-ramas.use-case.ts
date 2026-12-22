import { Inject, Injectable } from "@nestjs/common";
import type { BranchSummaries } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";

/** Every branch of both kinds, for the Administrador. */
@Injectable()
export class ListarTodasLasRamasUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListarTodasLasRamasUseCase.name);
  }

  async execute(): Promise<BranchSummaries> {
    this.logger.debug("Listing every branch");

    return { items: await this.branchRepository.listarTodas() };
  }
}
