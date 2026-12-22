import type { BranchAuditRecord, BranchAuditReport, BranchAuditReportQuery, ChatAuditRecord, SessionAuditReport, SessionAuditReportQuery } from "@repo/models";

export const AUDIT_REPOSITORY = Symbol("AUDIT_REPOSITORY");

export interface AuditRepository {
  listBranchAudit(branchId: string): Promise<BranchAuditRecord[]>;
  listChatAudit(branchId: string): Promise<ChatAuditRecord[]>;
  /** The changes of every branch, newest first, one page at a time. */
  reportBranches(query: BranchAuditReportQuery): Promise<BranchAuditReport>;
  /** Logins, logouts and failed attempts, newest first, one page at a time. */
  reportSessions(query: SessionAuditReportQuery): Promise<SessionAuditReport>;
}
