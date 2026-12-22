import { Module } from "@nestjs/common";
import { BranchesModule } from "../branches/branches.module";
import { UsersModule } from "../users/users.module";
import { ListBranchAuditUseCase } from "./application/use-cases/list-branch-audit.use-case";
import { ListChatAuditUseCase } from "./application/use-cases/list-chat-audit.use-case";
import { ReportBranchesAuditUseCase } from "./application/use-cases/report-branches-audit.use-case";
import { ReportSessionsAuditUseCase } from "./application/use-cases/report-sessions-audit.use-case";
import { AUDIT_REPOSITORY } from "./domain/audit.repository";
import { DrizzleAuditRepository } from "./infrastructure/drizzle-audit.repository";
import { AdminAuditController } from "./presentation/admin-audit.controller";
import { AuditController } from "./presentation/audit.controller";

@Module({
  imports: [BranchesModule, UsersModule],
  controllers: [AuditController, AdminAuditController],
  providers: [
    ListBranchAuditUseCase,
    ListChatAuditUseCase,
    ReportBranchesAuditUseCase,
    ReportSessionsAuditUseCase,
    { provide: AUDIT_REPOSITORY, useClass: DrizzleAuditRepository },
  ],
})
export class AuditModule {}
