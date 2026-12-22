import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const chatAudit = pgTable(
  "chat_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    branchId: uuid("branch_id").notNull(),
    conversationId: uuid("conversation_id"),
    messageId: uuid("message_id"),
    actorUserId: uuid("actor_user_id"),
    recipientUserId: uuid("recipient_user_id"),
    action: text("action").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
    messageCount: integer("message_count"),
  },
  (table) => [
    index("chat_audit_branch_occurred_idx").on(table.branchId, table.occurredAt),
    index("chat_audit_conversation_idx").on(table.conversationId),
    index("chat_audit_message_idx").on(table.messageId),
  ],
);
