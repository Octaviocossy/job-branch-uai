import { Inject, Injectable } from "@nestjs/common";
import type { BranchAuditReport, BranchAuditReportQuery } from "@repo/models";
import { AppLogger } from "../../../../shared/logger/app.logger";
import { AUDIT_REPOSITORY, type AuditRepository } from "../../domain/audit.repository";

/** The Administrador's report of the changes of the branches. Its Accion is what keeps everybody else out. */
@Injectable()
export class ReportBranchesAuditUseCase {
  constructor(
    @Inject(AUDIT_REPOSITORY) private readonly auditRepository: AuditRepository,
    private readonly logger: AppLogger,
  ) {
    this.logger.setContext(ReportBranchesAuditUseCase.name);
  }

  async execute(query: BranchAuditReportQuery, viewerId: string): Promise<BranchAuditReport> {
    const report = await this.auditRepository.reportBranches(query);

    this.logger.log(`Audit report of branches viewerId=${viewerId} total=${report.total}`);

    return report;
  }
}
