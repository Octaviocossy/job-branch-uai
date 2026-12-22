import type { PreguntaModel, Tecnologia } from "@repo/models";
import { integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { plantillasTest } from "./plantillas-test.schema";

// One row per Pregunta of either kind; `lenguaje`, `rubrica` and `plantilla_codigo` are only a code item's.
export const preguntas = pgTable("preguntas", {
  id: uuid("id").primaryKey().defaultRandom(),
  plantillaId: uuid("plantilla_id")
    .notNull()
    .references(() => plantillasTest.id, { onDelete: "cascade" }),
  tipo: text("tipo").$type<PreguntaModel["tipo"]>().notNull(),
  enunciado: text("enunciado").notNull(),
  puntaje: integer("puntaje").notNull(),
  orden: integer("orden").notNull(),
  // Null counts only toward the overall score.
  tecnologia: text("tecnologia").$type<Tecnologia>(),
  lenguaje: text("lenguaje"),
  rubrica: text("rubrica"),
  plantillaCodigo: text("plantilla_codigo"),
});
