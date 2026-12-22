import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Logins, logouts and failed attempts. Like the other audit tables it has no foreign key: no deletion reaches its rows.
export const sessionAudit = pgTable(
  "session_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Null when a failed attempt used an email nobody has. */
    usuarioId: uuid("usuario_id"),
    /** The email of the account, or the one the failed attempt used. Never a password. */
    email: text("email").notNull(),
    action: text("action").$type<"LOGIN" | "LOGOUT" | "LOGIN_FAILED">().notNull(),
    /** Null on a failed attempt: it starts no Sesion. */
    sesionId: uuid("sesion_id"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("session_audit_occurred_idx").on(table.occurredAt), index("session_audit_usuario_occurred_idx").on(table.usuarioId, table.occurredAt)],
);
