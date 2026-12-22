import { pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { suscripciones } from "./suscripciones.schema";
import { vacantes } from "./vacantes.schema";

// Which vacancies each alert notified its owner about: the source of its "vacantes notificadas" count.
export const suscripcionCoincidencias = pgTable(
  "suscripcion_coincidencias",
  {
    suscripcionId: uuid("suscripcion_id")
      .notNull()
      .references(() => suscripciones.id),
    vacanteId: uuid("vacante_id")
      .notNull()
      .references(() => vacantes.id),
  },
  (t) => [primaryKey({ columns: [t.suscripcionId, t.vacanteId] })],
);
