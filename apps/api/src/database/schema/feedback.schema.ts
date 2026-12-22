import { date, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { hitos } from "./hitos.schema";

// `fortalezas`, `debilidades` and `veredicto` are encrypted by the application (ADR-0102); scores and missing skills are
// not, because analytics reads them. A row from before these columns has another scale and no texts: it cannot be
// opened until the local reset.
export const feedback = pgTable("feedback", {
  id: uuid("id").primaryKey().defaultRandom(),
  // Unique: one Feedback per Hito (invariant 1).
  hitoId: uuid("hito_id")
    .notNull()
    .unique()
    .references(() => hitos.id),
  fechaEntrevista: date("fecha_entrevista").notNull(),
  tipoEntrevista: text("tipo_entrevista").notNull(),
  scoreTecnico: integer("score_tecnico").notNull(),
  scoreCultura: integer("score_cultura").notNull(),
  fortalezas: text("fortalezas").notNull(),
  debilidades: text("debilidades").notNull(),
  veredicto: text("veredicto").notNull(),
  habilidadesFaltantes: text("habilidades_faltantes").array().notNull().default([]),
});
