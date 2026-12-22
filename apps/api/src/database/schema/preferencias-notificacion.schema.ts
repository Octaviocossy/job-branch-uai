import type { NotificacionTipo } from "@repo/models";
import { boolean, pgTable, text, unique, uuid } from "drizzle-orm/pg-core";
import { usuarios } from "./usuarios.schema";

export const preferenciasNotificacion = pgTable(
  "preferencias_notificacion",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id),
    tipo: text("tipo").$type<NotificacionTipo>().notNull(),
    habilitada: boolean("habilitada").notNull().default(true),
    recibirEmail: boolean("recibir_email").notNull().default(false),
    obligatoria: boolean("obligatoria").notNull().default(false),
  },
  (t) => [unique("preferencias_notificacion_tipo_unique").on(t.usuarioId, t.tipo)],
);
