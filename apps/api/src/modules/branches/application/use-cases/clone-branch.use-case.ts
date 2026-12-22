import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { Application, CloneApplicationInput } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";
import { HITO_CREATED_EVENT, type HitoCreatedEvent } from "../../domain/events/hito-created.event";

/** Sends the Postulante and CvVersion of a branch into a new process. */
@Injectable()
export class CloneBranchUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(CloneBranchUseCase.name);
  }

  async execute(id: string, userId: string, destino: CloneApplicationInput): Promise<Application | null> {
    this.logger.debug(`Cloning branch id=${id} userId=${userId} destino=${destino.destino}`);
    const result = await this.branchRepository.clone(id, userId, destino);

    if (!result) {
      return null;
    }

    const { application, hito, usuarioId, recruiterUsuarioId } = result;

    // Emit AFTER persistence succeeds — never before (see §7). The process has just started, so there is no previous status.
    this.eventEmitter.emit(HITO_CREATED_EVENT, {
      branchId: application.id,
      hito,
      autorId: userId,
      estadoAnterior: null,
      usuarioId,
      recruiterUsuarioId,
    } satisfies HitoCreatedEvent);
    this.logger.log(`Branch cloned sourceId=${id} newId=${application.id}`);

    return application;
  }
}
