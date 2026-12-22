import type { BranchAuditRecord, ChatAuditRecord } from "@repo/models";

export const AUDIT_REPOSITORY = Symbol("AUDIT_REPOSITORY");

export interface AuditRepository {
  listBranchAudit(branchId: string): Promise<BranchAuditRecord[]>;
  listChatAudit(branchId: string): Promise<ChatAuditRecord[]>;
}
