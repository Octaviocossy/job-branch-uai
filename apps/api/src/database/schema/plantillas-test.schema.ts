import type { Tecnologia } from "@repo/models";
import { sql } from "drizzle-orm";
import { boolean, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

// A PlantillaTest (RF21). Borrador, Activa and Archivada come from `activa` and `fecha_publicacion`.
export const plantillasTest = pgTable(
  "plantillas_test",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    titulo: text("titulo").notNull(),
    descripcion: text("descripcion"),
    tecnologias: text("tecnologias").array().$type<Tecnologia[]>().notNull(),
    duracionMinutos: integer("duracion_minutos").notNull(),
    puntajeAprobacion: integer("puntaje_aprobacion").notNull(),
    version: text("version").notNull(),
    activa: boolean("activa").notNull().default(false),
    // Null until first published.
    fechaPublicacion: timestamp("fecha_publicacion", { withTimezone: true }),
    // Shared by every version of one template: the first one's id, whose row lasts as long as the family, since only a
    // published version is derived and only a draft discarded. No foreign key, so a restore needs no row order.
    familiaId: uuid("familia_id").notNull(),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("plantillas_test_version_unique").on(t.familiaId, t.version),
    // At most one active version per template.
    uniqueIndex("plantillas_test_activa_unique").on(t.familiaId).where(sql`${t.activa}`),
  ],
);
