import { Inject, Injectable } from "@nestjs/common";
import type { SessionAuditReport, SessionAuditReportQuery } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { AUDIT_REPOSITORY, type AuditRepository } from "../../domain/audit.repository";

/** The Administrador's report of the accesses. Its Accion is what keeps everybody else out. */
@Injectable()
export class ReportSessionsAuditUseCase {
  constructor(
    @Inject(AUDIT_REPOSITORY) private readonly auditRepository: AuditRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ReportSessionsAuditUseCase.name);
  }

  async execute(query: SessionAuditReportQuery, viewerId: string): Promise<SessionAuditReport> {
    const report = await this.auditRepository.reportSessions(query);

    this.logger.log(`Audit report of sessions viewerId=${viewerId} total=${report.total}`);

    return report;
  }
}
