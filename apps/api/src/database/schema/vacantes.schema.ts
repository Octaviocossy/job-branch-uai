import type { Modalidad, Seniority, VacanteEstado } from "@repo/models";
import { sql } from "drizzle-orm";
import { check, date, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { empresas } from "./empresas.schema";
import { usuarios } from "./usuarios.schema";

// One table for external and published vacancies: `recruiter_usuario_id` tells them apart (ADR-0104).
export const vacantes = pgTable(
  "vacantes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    titulo: text("titulo").notNull(),
    descripcion: text("descripcion").notNull(),
    tecnologiasRequeridas: text("tecnologias_requeridas").array().notNull().default([]),
    rangoSalarial: text("rango_salarial").notNull(),
    // Null only for a Borrador saved before its company is known.
    empresaId: uuid("empresa_id").references(() => empresas.id),
    recruiterUsuarioId: uuid("recruiter_usuario_id").references(() => usuarios.id),
    estado: text("estado").$type<VacanteEstado>(),
    modalidad: text("modalidad").$type<Modalidad>(),
    seniority: text("seniority").$type<Seniority>(),
    fechaPublicacion: timestamp("fecha_publicacion", { withTimezone: true }),
    fechaVencimiento: date("fecha_vencimiento"),
    fechaCierre: timestamp("fecha_cierre", { withTimezone: true }),
    // Set once every matching subscriber was notified; until then the dispatch job retries.
    suscriptoresNotificadosEn: timestamp("suscriptores_notificados_en", { withTimezone: true }),
  },
  (t) => [
    check("vacantes_publicada_check", sql`(${t.recruiterUsuarioId} is null) = (${t.estado} is null)`),
    check("vacantes_empresa_check", sql`${t.estado} is not distinct from 'Borrador' or ${t.empresaId} is not null`),
    index("vacantes_estado_vencimiento_idx").on(t.estado, t.fechaVencimiento),
    index("vacantes_recruiter_idx").on(t.recruiterUsuarioId),
  ],
);
