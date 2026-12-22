import { Inject, Injectable } from "@nestjs/common";
import { type CreateFeedbackInput, type Feedback, hitoEvaluativoSchema } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";
import { HitoNoEvaluableError, PostulacionArchivadaError } from "../../domain/errors/postulacion.errors";

@Injectable()
export class AddFeedbackUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(AddFeedbackUseCase.name);
  }

  /** Null when the caller does not work on the branch or the Hito is not on it. A process that ended still takes it. */
  async execute(branchId: string, hitoId: string, userId: string, input: CreateFeedbackInput): Promise<Feedback | null> {
    this.logger.debug(`Adding feedback branchId=${branchId} hitoId=${hitoId} userId=${userId}`);
    const branch = await this.branchRepository.findById(branchId, userId);

    // The other party reads the branch but does not work on it (invariant 26): to them there is nothing to write on.
    if (!branch?.puedeGestionar) {
      return null;
    }

    if (branch.archived) {
      throw new PostulacionArchivadaError();
    }

    const hito = branch.timeline.find((candidato) => candidato.id === hitoId);

    if (!hito) {
      return null;
    }

    const tipoEntrevista = hitoEvaluativoSchema.safeParse(hito.tipo);

    if (!tipoEntrevista.success) {
      throw new HitoNoEvaluableError();
    }

    // The interview's date and type are the Hito's: asking for them again would let the two disagree.
    const feedback = await this.branchRepository.addFeedback(branchId, hitoId, userId, { ...input, fechaEntrevista: hito.date, tipoEntrevista: tipoEntrevista.data });

    if (feedback) {
      this.logger.log(`Feedback added branchId=${branchId} hitoId=${hitoId}`);
      return feedback;
    }

    // Archived between the read and the write.
    if ((await this.branchRepository.findById(branchId, userId))?.archived) {
      throw new PostulacionArchivadaError();
    }

    return null;
  }
}
