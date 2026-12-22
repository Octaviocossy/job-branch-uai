import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { AgregarCandidatoInput, Application } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";
import { HITO_CREATED_EVENT, type HitoCreatedEvent } from "../../domain/events/hito-created.event";

/** A Recruiter opens a branch on their own published vacancy for a Postulante they picked. */
@Injectable()
export class AgregarCandidatoUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(AgregarCandidatoUseCase.name);
  }

  async execute(vacanteId: string, recruiterId: string, { postulanteId }: AgregarCandidatoInput): Promise<Application> {
    this.logger.debug(`Adding candidate vacanteId=${vacanteId} postulanteId=${postulanteId} recruiterId=${recruiterId}`);
    const { application, hito, usuarioId, recruiterUsuarioId } = await this.branchRepository.agregarCandidato(recruiterId, vacanteId, postulanteId);

    // Emit AFTER persistence succeeds — never before (see §7). The process has just started, so there is no previous status.
    this.eventEmitter.emit(HITO_CREATED_EVENT, {
      branchId: application.id,
      hito,
      autorId: recruiterId,
      estadoAnterior: null,
      usuarioId,
      recruiterUsuarioId,
    } satisfies HitoCreatedEvent);
    this.logger.log(`Candidate added vacanteId=${vacanteId} branchId=${application.id}`);

    return application;
  }
}
