import { Inject, Injectable } from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { RECORDATORIO_PENDIENTE_EVENT, type RecordatorioPendienteEvent } from "../../domain/events/recordatorio-pendiente.event";
import { FOLLOWUP_REPOSITORY, type FollowupRepository } from "../../domain/followup.repository";
import { calculateDaysSince, DEFAULT_FOLLOWUP_THRESHOLDS, debeRefrescarRecordatorio, todayIsoDate } from "../../domain/followup.utils";

/** Applies the reminder rule to every active Application, so a reminder no longer waits for someone to open Follow-up. */
@Injectable()
export class GenerarRecordatoriosDiariosUseCase {
  constructor(
    @Inject(FOLLOWUP_REPOSITORY) private readonly followupRepository: FollowupRepository,
    private readonly logger: AppLogger,
    private readonly eventEmitter: EventEmitter2,
  ) {
    this.logger.setContext(GenerarRecordatoriosDiariosUseCase.name);
  }

  async execute(): Promise<void> {
    const branches = await this.followupRepository.findAllActiveBranches();
    let pendientes = 0;

    for (const branch of branches) {
      const diasInactividad = calculateDaysSince(branch.lastUpdated);

      if (diasInactividad < DEFAULT_FOLLOWUP_THRESHOLDS.warn) {
        continue;
      }

      let recordatorio = await this.followupRepository.findRecordatorioByRamaId(branch.ramaId);

      if (debeRefrescarRecordatorio(recordatorio, diasInactividad)) {
        recordatorio = await this.followupRepository.upsertRecordatorio({
          ramaId: branch.ramaId,
          fechaVencimiento: todayIsoDate(),
          diasInactividad,
          estado: "pendiente",
        });
      }

      if (recordatorio?.estado !== "pendiente") {
        continue;
      }

      pendientes += 1;
      this.eventEmitter.emit(RECORDATORIO_PENDIENTE_EVENT, {
        ramaId: branch.ramaId,
        usuarioId: branch.usuarioId,
        recruiterUsuarioId: branch.recruiterUsuarioId,
        lastUpdated: branch.lastUpdated,
        diasInactividad,
      } satisfies RecordatorioPendienteEvent);
    }

    this.logger.log(`Checked ${branches.length} active branch(es), ${pendientes} pending reminder(s)`);
  }
}
