import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { Application, ArchiveApplicationInput } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";
import { PostulacionArchivadaError } from "../../domain/errors/postulacion.errors";
import { BRANCH_ARCHIVED_EVENT, type BranchArchivedEvent } from "../../domain/events/branch-archived.event";

@Injectable()
export class ArchiveBranchUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(ArchiveBranchUseCase.name);
  }

  async execute(id: string, userId: string, { motivo }: ArchiveApplicationInput): Promise<Application | null> {
    this.logger.debug(`Archiving branch id=${id} userId=${userId}`);
    if (!(await this.buscarArchivable(id, userId))) {
      return null;
    }

    const result = await this.branchRepository.archive(id, userId, motivo);

    if (!result) {
      // Someone else wrote first: answer with what the branch became.
      await this.buscarArchivable(id, userId);
      return null;
    }

    const { application: branch, hito, usuarioId, recruiterUsuarioId } = result;

    // Emit AFTER persistence succeeds — never before (see §7).
    this.eventEmitter.emit(BRANCH_ARCHIVED_EVENT, { branch, hitoId: hito.id, autorId: userId, usuarioId, recruiterUsuarioId } satisfies BranchArchivedEvent);
    this.logger.log(`Branch archived id=${branch.id}`);

    return branch;
  }

  /** Null when there is no such branch for the caller to work on; throws when it is already archived. */
  private async buscarArchivable(id: string, userId: string): Promise<Application | null> {
    const actual = await this.branchRepository.findById(id, userId);

    if (!actual?.puedeGestionar) {
      return null;
    }

    if (actual.archived) {
      throw new PostulacionArchivadaError();
    }

    return actual;
  }
}
