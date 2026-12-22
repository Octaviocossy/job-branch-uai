import { boolean, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { evaluacionesTecnicas } from "./evaluaciones-tecnicas.schema";
import { preguntas } from "./preguntas.schema";

// A RespuestaCandidato (RF23): the Postulante's answer to one Pregunta. A question left unanswered has no row.
export const respuestasCandidato = pgTable(
  "respuestas_candidato",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    evaluacionId: uuid("evaluacion_id")
      .notNull()
      .references(() => evaluacionesTecnicas.id),
    preguntaId: uuid("pregunta_id")
      .notNull()
      .references(() => preguntas.id),
    // The id of the chosen option, or the code. Not encrypted (ADR-0102).
    contenido: text("contenido").notNull(),
    fechaRespuesta: timestamp("fecha_respuesta", { withTimezone: true }).notNull(),
    puntajeAsignado: integer("puntaje_asignado"),
    requiereRevision: boolean("requiere_revision").notNull().default(false),
  },
  (t) => [unique("respuestas_evaluacion_pregunta_unique").on(t.evaluacionId, t.preguntaId)],
);
