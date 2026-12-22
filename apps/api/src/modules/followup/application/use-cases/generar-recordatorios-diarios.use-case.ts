import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import type { FollowupThresholds, Recordatorio } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { RECORDATORIO_PENDIENTE_EVENT, type RecordatorioPendienteEvent } from "../../domain/events/recordatorio-pendiente.event";
import { FOLLOWUP_REPOSITORY, FOLLOWUP_THRESHOLDS, type FollowupBranch, type FollowupRepository } from "../../domain/followup.repository";
import { calculateDaysSince, debeRefrescarRecordatorio, estaSilenciada } from "../../domain/followup.utils";

/** Applies the reminder rule to every active Application, so a reminder no longer waits for someone to open Follow-up. */
@Injectable()
export class GenerarRecordatoriosDiariosUseCase {
  constructor(
    @Inject(FOLLOWUP_REPOSITORY) private readonly followupRepository: FollowupRepository,
    @Inject(FOLLOWUP_THRESHOLDS) private readonly thresholds: FollowupThresholds,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(GenerarRecordatoriosDiariosUseCase.name);
  }

  async execute(): Promise<void> {
    const branches = await this.followupRepository.findAllActiveBranches();
    const esperando = branches
      .map((branch) => ({ branch, diasInactividad: calculateDaysSince(branch.lastUpdated) }))
      .filter(({ diasInactividad }) => diasInactividad >= this.thresholds.warn);
    const recordatorios = await this.followupRepository.findRecordatorios(esperando.map(({ branch }) => branch.ramaId));
    let pendientes = 0;

    for (const { branch, diasInactividad } of esperando) {
      // One branch that fails must not leave the ones behind it without their reminder (RF_Core_13, flow A).
      try {
        if (await this.recordar(branch, diasInactividad, recordatorios.get(branch.ramaId) ?? null)) {
          pendientes += 1;
        }
      } catch (error) {
        this.logger.error(`Failed to raise the reminder of branch id=${branch.ramaId}`, error);
      }
    }

    this.logger.log(`Checked ${branches.length} active branch(es), ${pendientes} pending reminder(s)`);
  }

  /** Announces the branch's pending reminder, raising it first if it has to; false when there is none to announce. */
  private async recordar(branch: FollowupBranch, diasInactividad: number, existente: Recordatorio | null): Promise<boolean> {
    if (estaSilenciada(existente, branch.lastUpdated, diasInactividad, this.thresholds.warn)) {
      return false;
    }

    const recordatorio = debeRefrescarRecordatorio(existente)
      ? await this.followupRepository.upsertRecordatorio({ ramaId: branch.ramaId, fechaVencimiento: hoyArgentina(), diasInactividad, estado: "pendiente" })
      : existente;

    if (recordatorio?.estado !== "pendiente") {
      return false;
    }

    this.eventEmitter.emit(RECORDATORIO_PENDIENTE_EVENT, {
      ramaId: branch.ramaId,
      usuarioId: branch.usuarioId,
      recruiterUsuarioId: branch.recruiterUsuarioId,
      lastUpdated: branch.lastUpdated,
      diasInactividad,
    } satisfies RecordatorioPendienteEvent);

    return true;
  }
}
