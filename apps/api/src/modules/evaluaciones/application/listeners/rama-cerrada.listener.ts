import { Injectable } from "@nestjs/common";
import { OnEvent } from "@nestjs/event-emitter";
import { TERMINAL_STATUSES } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { BRANCH_ARCHIVED_EVENT, type BranchArchivedEvent } from "../../../branches/domain/events/branch-archived.event";
import { HITO_CREATED_EVENT, type HitoCreatedEvent } from "../../../branches/domain/events/hito-created.event";
import { CerrarEvaluacionesDeRamaUseCase } from "../use-cases/cerrar-evaluaciones-de-rama.use-case";

/** A branch closes by being archived or by reaching a terminal status: its evaluations react to both (ADR-0106). */
@Injectable()
export class RamaCerradaListener {
  constructor(
    private readonly cerrarEvaluaciones: CerrarEvaluacionesDeRamaUseCase,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(RamaCerradaListener.name);
  }

  @OnEvent(BRANCH_ARCHIVED_EVENT)
  async handleBranchArchived({ branch }: BranchArchivedEvent): Promise<void> {
    await this.cerrar(branch.id);
  }

  @OnEvent(HITO_CREATED_EVENT)
  async handleHitoCreated({ branchId, hito }: HitoCreatedEvent): Promise<void> {
    if (TERMINAL_STATUSES.includes(hito.status)) {
      await this.cerrar(branchId);
    }
  }

  private async cerrar(ramaId: string): Promise<void> {
    try {
      await this.cerrarEvaluaciones.execute(ramaId);
    } catch (error) {
      this.logger.error(`Failed to cancel the evaluaciones of rama id=${ramaId}`, error);
    }
  }
}
