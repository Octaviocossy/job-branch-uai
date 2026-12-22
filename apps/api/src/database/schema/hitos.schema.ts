import { sql } from "drizzle-orm";
import { date, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { applications } from "./applications.schema";
import { usuarios } from "./usuarios.schema";

export const hitos = pgTable("hitos", {
  id: uuid("id").primaryKey().defaultRandom(),
  ramaId: uuid("rama_id")
    .notNull()
    .references(() => applications.id),
  date: date("date").notNull(),
  status: text("status").notNull(),
  daysInStage: integer("days_in_stage"),
  tipo: text("tipo").notNull(),
  fechaRecordatorioFollowUp: date("fecha_recordatorio_follow_up"),
  observaciones: text("observaciones"),
  // Null when the application itself recorded the Hito (SYSTEM).
  autorId: uuid("autor_id").references(() => usuarios.id),
  // `clock_timestamp()`, not `now()`: `now()` is the start of the transaction and would tie two Hitos recorded together.
  registradoEn: timestamp("registrado_en", { withTimezone: true }).notNull().default(sql`clock_timestamp()`),
});
