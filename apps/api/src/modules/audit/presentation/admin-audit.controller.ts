import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { type BranchAuditReportQuery, branchAuditReportQuerySchema, type SessionAuditReportQuery, sessionAuditReportQuerySchema } from "@repo/models";
import { RequiereAccion } from "../../../common/decorators/requiere-accion.decorator";
import { PermissionsGuard } from "../../../common/guards/permissions.guard";
import { ZodValidationPipe } from "../../../common/pipes/zod-validation.pipe";
import { CurrentUser } from "../../../shared/auth/current-user.decorator";
import type { JwtPayload } from "../../../shared/auth/jwt.service";
import { JwtAuthGuard } from "../../../shared/auth/jwt-auth.guard";
import { ReportBranchesAuditUseCase } from "../application/use-cases/report-branches-audit.use-case";
import { ReportSessionsAuditUseCase } from "../application/use-cases/report-sessions-audit.use-case";

@UseGuards(JwtAuthGuard, PermissionsGuard)
@Controller("admin/audit")
export class AdminAuditController {
  constructor(
    private readonly reportBranchesAuditUseCase: ReportBranchesAuditUseCase,
    private readonly reportSessionsAuditUseCase: ReportSessionsAuditUseCase,
  ) {}

  @Get("branches")
  @RequiereAccion("auditReport.viewBranches")
  branches(@CurrentUser() user: JwtPayload, @Query(new ZodValidationPipe(branchAuditReportQuerySchema)) query: BranchAuditReportQuery) {
    return this.reportBranchesAuditUseCase.execute(query, user.sub);
  }

  @Get("sessions")
  @RequiereAccion("auditReport.viewSessions")
  sessions(@CurrentUser() user: JwtPayload, @Query(new ZodValidationPipe(sessionAuditReportQuerySchema)) query: SessionAuditReportQuery) {
    return this.reportSessionsAuditUseCase.execute(query, user.sub);
  }
}
