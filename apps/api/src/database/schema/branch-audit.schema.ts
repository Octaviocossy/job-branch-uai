import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const branchAudit = pgTable(
  "branch_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id").notNull(),
    actorUserId: uuid("actor_user_id"),
    action: text("action").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    beforeSnapshot: jsonb("before_snapshot").$type<Record<string, unknown> | null>(),
    afterSnapshot: jsonb("after_snapshot").$type<Record<string, unknown> | null>(),
    hitoId: uuid("hito_id"),
    correlationId: uuid("correlation_id"),
  },
  (table) => [index("branch_audit_branch_occurred_idx").on(table.branchId, table.occurredAt)],
);
