import { integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { respuestasCandidato } from "./respuestas-candidato.schema";
import { usuarios } from "./usuarios.schema";

// A CorreccionManual (RF24): a Recruiter's score of one answered code item. Scoring it again replaces the row.
export const correccionesManuales = pgTable(
  "correcciones_manuales",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    respuestaId: uuid("respuesta_id")
      .notNull()
      .references(() => respuestasCandidato.id),
    evaluadorUsuarioId: uuid("evaluador_usuario_id")
      .notNull()
      .references(() => usuarios.id),
    fechaCorreccion: timestamp("fecha_correccion", { withTimezone: true }).notNull(),
    // Encrypted by the application (ADR-0102).
    observaciones: text("observaciones").notNull(),
    puntajeAjustado: integer("puntaje_ajustado").notNull(),
  },
  (t) => [unique("correcciones_respuesta_unique").on(t.respuestaId)],
);
