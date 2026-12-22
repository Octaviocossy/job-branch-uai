import { Module } from "@nestjs/common";
import { BranchesModule } from "../branches/branches.module";
import { UsersModule } from "../users/users.module";
import { ListBranchAuditUseCase } from "./application/use-cases/list-branch-audit.use-case";
import { ListChatAuditUseCase } from "./application/use-cases/list-chat-audit.use-case";
import { AUDIT_REPOSITORY } from "./domain/audit.repository";
import { DrizzleAuditRepository } from "./infrastructure/drizzle-audit.repository";
import { AuditController } from "./presentation/audit.controller";

@Module({
  imports: [BranchesModule, UsersModule],
  controllers: [AuditController],
  providers: [ListBranchAuditUseCase, ListChatAuditUseCase, { provide: AUDIT_REPOSITORY, useClass: DrizzleAuditRepository }],
})
export class AuditModule {}
