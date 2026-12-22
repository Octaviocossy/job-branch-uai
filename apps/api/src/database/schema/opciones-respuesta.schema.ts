import { boolean, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { preguntas } from "./preguntas.schema";

export const opcionesRespuesta = pgTable("opciones_respuesta", {
  id: uuid("id").primaryKey().defaultRandom(),
  preguntaId: uuid("pregunta_id")
    .notNull()
    .references(() => preguntas.id, { onDelete: "cascade" }),
  texto: text("texto").notNull(),
  esCorrecta: boolean("es_correcta").notNull(),
  orden: integer("orden").notNull(),
});
