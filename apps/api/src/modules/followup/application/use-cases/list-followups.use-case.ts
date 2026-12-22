import { Inject, Injectable } from "@nestjs/common";
import type { FollowupItem, FollowupListResponse, FollowupThresholds } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { FOLLOWUP_REPOSITORY, FOLLOWUP_THRESHOLDS, type FollowupRepository } from "../../domain/followup.repository";
import { calculateDaysSince, calculateUrgency, estaSilenciada } from "../../domain/followup.utils";

/** The branches the caller works on, ordered by how long they have waited. It only reads. */
@Injectable()
export class ListFollowupsUseCase {
  constructor(
    @Inject(FOLLOWUP_REPOSITORY) private readonly followupRepository: FollowupRepository,
    @Inject(FOLLOWUP_THRESHOLDS) private readonly thresholds: FollowupThresholds,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ListFollowupsUseCase.name);
  }

  async execute(usuarioId: string): Promise<FollowupListResponse> {
    this.logger.debug(`Listing followups for user=${usuarioId}`);

    const branches = await this.followupRepository.findActiveBranches(usuarioId);
    const recordatorios = await this.followupRepository.findRecordatorios(branches.map((branch) => branch.ramaId));
    const items: FollowupItem[] = [];

    for (const branch of branches) {
      const daysSince = calculateDaysSince(branch.lastUpdated);

      if (estaSilenciada(recordatorios.get(branch.ramaId) ?? null, branch.lastUpdated, daysSince, this.thresholds.warn)) {
        continue;
      }

      items.push({
        ramaId: branch.ramaId,
        company: branch.company,
        role: branch.role,
        status: branch.status,
        lastUpdated: branch.lastUpdated,
        daysSince,
        urgency: calculateUrgency(daysSince, this.thresholds),
        contacto: branch.contacto,
      });
    }

    items.sort((a, b) => b.daysSince - a.daysSince);

    const summary = {
      critical: items.filter((item) => item.urgency === "critical").length,
      warn: items.filter((item) => item.urgency === "warn").length,
      ok: items.filter((item) => item.urgency === "ok").length,
    };

    this.logger.log(`Listed ${items.length} active followup(s) for user=${usuarioId}`);

    return { items, summary, thresholds: this.thresholds };
  }
}
