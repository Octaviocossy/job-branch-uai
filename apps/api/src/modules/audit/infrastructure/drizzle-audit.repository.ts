import { Inject, Injectable } from "@nestjs/common";
import type { BranchAuditRecord, ChatAuditRecord } from "@repo/models";
import { desc, eq } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { branchAudit, chatAudit } from "../../../database/schema";
import type { AuditRepository } from "../domain/audit.repository";

@Injectable()
export class DrizzleAuditRepository implements AuditRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async listBranchAudit(branchId: string): Promise<BranchAuditRecord[]> {
    const rows = await this.db.select().from(branchAudit).where(eq(branchAudit.branchId, branchId)).orderBy(desc(branchAudit.occurredAt));

    return rows.map((row) => ({
      ...row,
      occurredAt: row.occurredAt,
    }));
  }

  async listChatAudit(branchId: string): Promise<ChatAuditRecord[]> {
    const rows = await this.db.select().from(chatAudit).where(eq(chatAudit.branchId, branchId)).orderBy(desc(chatAudit.occurredAt));

    return rows.map((row) => ({
      ...row,
      occurredAt: row.occurredAt,
    }));
  }
}
