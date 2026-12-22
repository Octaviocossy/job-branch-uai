import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { BranchSummary } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { BRANCH_REPOSITORY, type BranchRepository } from "../../domain/branch.repository";
import { PostulacionActivaError } from "../../domain/errors/postulacion.errors";
import { BRANCH_REACTIVATED_EVENT, type BranchReactivatedEvent } from "../../domain/events/branch-reactivated.event";

/** The Administrador brings an archived branch of either kind back to the boards, with the status it had. */
@Injectable()
export class ReactivarRamaUseCase {
  constructor(
    @Inject(BRANCH_REPOSITORY) private readonly branchRepository: BranchRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(ReactivarRamaUseCase.name);
  }

  async execute(id: string, administradorId: string): Promise<BranchSummary | null> {
    this.logger.debug(`Reactivating branch id=${id}`);
    const rama = await this.branchRepository.buscarResumen(id);

    if (!rama) {
      return null;
    }

    if (!rama.archived) {
      throw new PostulacionActivaError();
    }

    const hito = await this.branchRepository.reactivar(id, administradorId, { tipo: "Reactivación", date: hoyArgentina(), status: rama.status });

    if (!hito) {
      // Someone else reactivated it since it was read.
      if ((await this.branchRepository.buscarResumen(id))?.archived === false) {
        throw new PostulacionActivaError();
      }

      return null;
    }

    // Emit AFTER persistence succeeds — never before (see §7).
    this.eventEmitter.emit(BRANCH_REACTIVATED_EVENT, {
      branchId: id,
      hitoId: hito.id,
      autorId: administradorId,
      usuarioId: rama.postulante.usuarioId,
      recruiterUsuarioId: rama.responsable?.usuarioId ?? null,
    } satisfies BranchReactivatedEvent);
    this.logger.log(`Branch reactivated id=${id}`);

    return this.branchRepository.buscarResumen(id);
  }
}
