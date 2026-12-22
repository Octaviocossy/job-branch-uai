import type { NotificacionEstado, NotificacionTipo, TipoOrigen } from "@repo/models";
import { index, integer, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { usuarios } from "./usuarios.schema";

export type EstadoEmail = "Pendiente" | "Enviado" | "Fallido" | "Omitido";

export const notificaciones = pgTable(
  "notificaciones",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    usuarioId: uuid("usuario_id")
      .notNull()
      .references(() => usuarios.id),
    tipo: text("tipo").$type<NotificacionTipo>().notNull(),
    titulo: text("titulo").notNull(),
    mensaje: text("mensaje").notNull(),
    fechaEmision: timestamp("fecha_emision", { withTimezone: true }).notNull().defaultNow(),
    fechaLectura: timestamp("fecha_lectura", { withTimezone: true }),
    estado: text("estado").$type<NotificacionEstado>().notNull().default("Pendiente"),
    tipoOrigen: text("tipo_origen").$type<TipoOrigen>().notNull(),
    // No foreign key: the origin lives in one of several tables and may be gone by the time it is opened.
    idOrigen: uuid("id_origen").notNull(),
    // Identifies the event, so the same event never notifies the same Usuario twice.
    claveEvento: text("clave_evento").notNull(),
    // The email copy is tracked apart from `estado`: its outcome never changes the notification. Null: no copy.
    estadoEmail: text("estado_email").$type<EstadoEmail>(),
    intentosEmail: integer("intentos_email").notNull().default(0),
    proximoEnvioEmail: timestamp("proximo_envio_email", { withTimezone: true }),
  },
  (t) => [
    unique("notificaciones_evento_unique").on(t.usuarioId, t.tipo, t.claveEvento),
    index("notificaciones_bandeja_idx").on(t.usuarioId, t.estado, t.fechaEmision),
    index("notificaciones_envio_idx").on(t.estadoEmail, t.proximoEnvioEmail),
  ],
);
