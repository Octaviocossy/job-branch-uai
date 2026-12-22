import { Controller, Get, Param, ParseUUIDPipe, UseGuards } from "@nestjs/common";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ListBranchAuditUseCase } from "../application/use-cases/list-branch-audit.use-case";
import { ListChatAuditUseCase } from "../application/use-cases/list-chat-audit.use-case";

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("branches")
export class AuditController {
  constructor(
    private readonly listBranchAuditUseCase: ListBranchAuditUseCase,
    private readonly listChatAuditUseCase: ListChatAuditUseCase,
  ) {}

  @Get(":id/audit")
  @RequiereAccion("audit.viewBranch")
  listBranchAudit(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.listBranchAuditUseCase.execute(id, user.sub);
  }

  @Get(":id/chat-audit")
  @RequiereAccion("audit.viewChat")
  listChatAudit(@CurrentUser() user: JwtPayload, @Param("id", ParseUUIDPipe) id: string) {
    return this.listChatAuditUseCase.execute(id, user.sub);
  }
}
