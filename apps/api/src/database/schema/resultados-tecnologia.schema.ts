import type { Tecnologia } from "@repo/models";
import { boolean, integer, pgTable, text, unique, uuid } from "drizzle-orm/pg-core";
import { evaluacionesTecnicas } from "./evaluaciones-tecnicas.schema";

// A ResultadoTecnologia (RF25): the score of one corrected evaluation for one technology. Written once.
export const resultadosTecnologia = pgTable(
  "resultados_tecnologia",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    evaluacionId: uuid("evaluacion_id")
      .notNull()
      .references(() => evaluacionesTecnicas.id),
    tecnologia: text("tecnologia").$type<Tecnologia>().notNull(),
    puntajeObtenido: integer("puntaje_obtenido").notNull(),
    puntajeMaximo: integer("puntaje_maximo").notNull(),
    aprobada: boolean("aprobada").notNull(),
  },
  (t) => [unique("resultados_evaluacion_tecnologia_unique").on(t.evaluacionId, t.tecnologia)],
);
