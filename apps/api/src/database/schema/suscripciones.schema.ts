import type { Modalidad, Seniority, SuscripcionEstado, Tecnologia } from "@repo/models";
import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { usuarios } from "./usuarios.schema";

// A null `modalidad` or `seniority` means any.
export const suscripciones = pgTable(
  "suscripciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id),
    tecnologias: text("tecnologias").array().$type<Tecnologia[]>().notNull(),
    modalidad: text("modalidad").$type<Modalidad>(),
    seniority: text("seniority").$type<Seniority>(),
    estado: text("estado").$type<SuscripcionEstado>().notNull().default("Activa"),
    fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("suscripciones_usuario_idx").on(t.usuarioId)],
);
