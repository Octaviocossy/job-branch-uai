import { boolean, customType, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { usuarios } from "./usuarios.schema";
import { vacantes } from "./vacantes.schema";

export const bytea = customType<{ data: Buffer }>({
  dataType: () => "bytea",
});

export const cvVersions = pgTable("cv_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  usuarioId: uuid("usuario_id")
    .notNull()
    .references(() => usuarios.id),
  name: text("name").notNull(),
  focus: text("focus").notNull(),
  tags: text("tags").array().notNull().default([]),
  esPerfilSalida: boolean("es_perfil_salida").notNull().default(false),
  estado: text("estado").notNull(),
  // `archivo_cv` and `carta_presentacion` are encrypted by the application (ADR-0102).
  archivoCv: bytea("archivo_cv"),
  archivoNombre: text("archivo_nombre"),
  archivoTipo: text("archivo_tipo"),
  cartaPresentacion: text("carta_presentacion"),
  tamanioBytes: integer("tamanio_bytes"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  snapshotVacanteId: uuid("snapshot_vacante_id").references(() => vacantes.id),
});
