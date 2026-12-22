import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { type Application, type CreateHitoInput, ESTADO_DE_HITO, TERMINAL_STATUSES } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";
import { PostulacionArchivadaError, PostulacionFinalizadaError } from "../../domain/errors/postulacion.errors";
import { HITO_CREATED_EVENT, type HitoCreatedEvent } from "../../domain/events/hito-created.event";

@Injectable()
export class AddHitoUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(AddHitoUseCase.name);
  }

  async execute(branchId: string, userId: string, input: CreateHitoInput): Promise<Application | null> {
    const branch = await this.buscarAbierta(branchId, userId);

    if (!branch) {
      return null;
    }

    const status = ESTADO_DE_HITO[input.tipo];
    const daysInStage = this.daysSinceLastHito(branch, input.date);
    const result = await this.branchRepository.addHito(branchId, userId, { ...input, status, daysInStage });

    if (!result) {
      // The write refused what the read allowed, so the branch changed in between: answer with what it became.
      await this.buscarAbierta(branchId, userId);
      return null;
    }

    // Emit AFTER persistence succeeds — never before (see §7).
    this.eventEmitter.emit(HITO_CREATED_EVENT, {
      branchId,
      hito: result.hito,
      autorId: userId,
      estadoAnterior: branch.status,
      usuarioId: result.usuarioId,
      recruiterUsuarioId: result.recruiterUsuarioId,
    } satisfies HitoCreatedEvent);
    this.logger.log(`Hito added branchId=${branchId} tipo=${input.tipo} status=${status}`);

    return result.application;
  }

  /** The branch the caller may record a Hito on (invariant 9); null when there is none for them. */
  private async buscarAbierta(branchId: string, userId: string): Promise<Application | null> {
    const branch = await this.branchRepository.findById(branchId, userId);

    // The other party reads the branch but does not work on it (invariant 26): to them there is nothing to write on.
    if (!branch?.puedeGestionar) {
      return null;
    }

    if (branch.archived) {
      throw new PostulacionArchivadaError();
    }

    if (TERMINAL_STATUSES.includes(branch.status)) {
      throw new PostulacionFinalizadaError();
    }

    return branch;
  }

  private daysSinceLastHito(branch: Application, nextDate: string): number | undefined {
    const lastHito = branch.timeline.at(-1);

    if (!lastHito) {
      return undefined;
    }

    const diffMs = new Date(nextDate).getTime() - new Date(lastHito.date).getTime();
    return Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
  }
}
