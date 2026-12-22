import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { FollowupThresholds } from "@repo/models";
import type { Env } from "../../config/env.validation";
import { RecordatoriosJob } from "./application/jobs/recordatorios.job";
import { GenerarRecordatoriosDiariosUseCase } from "./application/use-cases/generar-recordatorios-diarios.use-case";
import { ListFollowupsUseCase } from "./application/use-cases/list-followups.use-case";
import { MarkFollowupDoneUseCase } from "./application/use-cases/mark-followup-done.use-case";
import { FOLLOWUP_REPOSITORY, FOLLOWUP_THRESHOLDS } from "./domain/followup.repository";
import { DrizzleFollowupRepository } from "./infrastructure/drizzle-followup.repository";
import { FollowupController } from "./presentation/followup.controller";

@Module({
  controllers: [FollowupController],
  providers: [
    ListFollowupsUseCase,
    MarkFollowupDoneUseCase,
    GenerarRecordatoriosDiariosUseCase,
    RecordatoriosJob,
    { provide: FOLLOWUP_REPOSITORY, useClass: DrizzleFollowupRepository },
    {
      provide: FOLLOWUP_THRESHOLDS,
      inject: [ConfigService],
      useFactory: (configService: ConfigService<Env, true>): FollowupThresholds => ({
        warn: configService.get("FOLLOWUP_WARN_DAYS", { infer: true }),
        critical: configService.get("FOLLOWUP_CRITICAL_DAYS", { infer: true }),
      }),
    },
  ],
})
export class FollowupModule {}
