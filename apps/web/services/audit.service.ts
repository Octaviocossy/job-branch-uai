import type { BranchAuditReport, BranchAuditReportQuery, SessionAuditReport, SessionAuditReportQuery, TResult } from "@/models";
import { api } from "@/utilities/api.utility";

/** The Administrador's audit reports. */
export const audit_service = {
  branches: (query: BranchAuditReportQuery, signal?: AbortSignal): Promise<TResult<BranchAuditReport>> => api.get<BranchAuditReport>("/admin/audit/branches", query, signal),

  sessions: (query: SessionAuditReportQuery, signal?: AbortSignal): Promise<TResult<SessionAuditReport>> => api.get<SessionAuditReport>("/admin/audit/sessions", query, signal),
};
