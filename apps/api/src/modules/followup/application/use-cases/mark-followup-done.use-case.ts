import { Inject, Injectable } from "@nestjs/common";
import type { Recordatorio } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { hoyArgentina } from "../../../../shared/time/fecha-argentina";
import { usuarioQueGestiona } from "../../../branches/domain/quien-gestiona";
import { FOLLOWUP_REPOSITORY, type FollowupRepository } from "../../domain/followup.repository";
import { calculateDaysSince } from "../../domain/followup.utils";

@Injectable()
export class MarkFollowupDoneUseCase {
  constructor(
    @Inject(FOLLOWUP_REPOSITORY) private readonly followupRepository: FollowupRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(MarkFollowupDoneUseCase.name);
  }

  async execute(usuarioId: string, ramaId: string): Promise<Recordatorio | null> {
    this.logger.debug(`Marking followup done rama=${ramaId} user=${usuarioId}`);
    const branch = await this.followupRepository.findBranchById(ramaId);

    // Only whoever works on the branch answers its reminder: the responsible Recruiter, or the Postulante of a
    // branch that has none (invariant 26).
    if (!branch || usuarioQueGestiona(branch) !== usuarioId) {
      this.logger.warn(`Branch not found or not worked on by the user rama=${ramaId} user=${usuarioId}`);
      return null;
    }

    const daysSince = calculateDaysSince(branch.lastUpdated);
    const resolved = await this.followupRepository.upsertRecordatorio({
      ramaId,
      fechaVencimiento: hoyArgentina(),
      diasInactividad: daysSince,
      estado: "resuelto",
    });

    this.logger.log(`Resolved reminder rama=${ramaId} user=${usuarioId}`);

    return resolved;
  }
}
