import { Module } from "@nestjs/common";
import { RecordatoriosJob } from "./application/jobs/recordatorios.job";
import { GenerarRecordatoriosDiariosUseCase } from "./application/use-cases/generar-recordatorios-diarios.use-case";
import { GenerateRemindersUseCase } from "./application/use-cases/generate-reminders.use-case";
import { ListFollowupsUseCase } from "./application/use-cases/list-followups.use-case";
import { MarkFollowupDoneUseCase } from "./application/use-cases/mark-followup-done.use-case";
import { FOLLOWUP_REPOSITORY } from "./domain/followup.repository";
import { DrizzleFollowupRepository } from "./infrastructure/drizzle-followup.repository";
import { FollowupController } from "./presentation/followup.controller";

@Module({
  controllers: [FollowupController],
  providers: [
    ListFollowupsUseCase,
    GenerateRemindersUseCase,
    MarkFollowupDoneUseCase,
    GenerarRecordatoriosDiariosUseCase,
    RecordatoriosJob,
    { provide: FOLLOWUP_REPOSITORY, useClass: DrizzleFollowupRepository },
  ],
})
export class FollowupModule {}
