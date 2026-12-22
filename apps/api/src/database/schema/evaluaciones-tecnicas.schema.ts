import type { EvaluacionEstado } from "@repo/models";
import { sql } from "drizzle-orm";
import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { applications } from "./applications.schema";
import { plantillasTest } from "./plantillas-test.schema";
import { usuarios } from "./usuarios.schema";

// An EvaluacionTecnica (RF22): one assignment of a template to a branch. The Postulante is the branch's.
export const evaluacionesTecnicas = pgTable(
  "evaluaciones_tecnicas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ramaId: uuid("rama_id")
      .notNull()
      .references(() => applications.id),
    plantillaId: uuid("plantilla_id")
      .notNull()
      .references(() => plantillasTest.id),
    // Who assigned it. Who corrects it is read from the branch, which can be reassigned.
    recruiterUsuarioId: uuid("recruiter_usuario_id")
      .notNull()
      .references(() => usuarios.id),
    fechaAsignacion: timestamp("fecha_asignacion", { withTimezone: true }).notNull(),
    fechaLimite: timestamp("fecha_limite", { withTimezone: true }).notNull(),
    fechaInicio: timestamp("fecha_inicio", { withTimezone: true }),
    fechaEntrega: timestamp("fecha_entrega", { withTimezone: true }),
    fechaVeredicto: timestamp("fecha_veredicto", { withTimezone: true }),
    estado: text("estado").$type<EvaluacionEstado>().notNull(),
    puntajeObtenido: integer("puntaje_obtenido"),
    puntajeMaximo: integer("puntaje_maximo").notNull(),
    aprobada: boolean("aprobada"),
  },
  (t) => [
    index("evaluaciones_rama_idx").on(t.ramaId),
    // At most one evaluation waiting to be taken or being taken per template on a branch.
    uniqueIndex("evaluaciones_vigente_unique").on(t.ramaId, t.plantillaId).where(sql`${t.estado} in ('Asignada', 'EnCurso')`),
  ],
);
