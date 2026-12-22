import { Inject, Injectable } from "@nestjs/common";
import type { ListarNotificacionesQuery, NotificacionEstado, NotificacionVista } from "@repo/models";
import { and, asc, count, desc, eq, inArray, lt, lte, sql } from "drizzle-orm";
import { DRIZZLE } from "../../../database/database.constants";
import type { Database } from "../../../database/database.module";
import { notificaciones, usuarios } from "../../../database/schema/index";
import { Notificacion } from "../domain/notificacion";
import type { EmailPendiente, NotificacionRepository, PaginaNotificaciones, ResultadoEmail } from "../domain/notificacion.repository";

const ESTADOS_POR_VISTA: Record<NotificacionVista, NotificacionEstado[]> = {
  todas: ["Entregada", "Leída"],
  "no-leidas": ["Entregada"],
  archivadas: ["Archivada"],
};

@Injectable()
export class DrizzleNotificacionRepository implements NotificacionRepository {
  constructor(@Inject(DRIZZLE) private readonly db: Database) {}

  async agregar(notificacion: Notificacion): Promise<boolean> {
    const insertadas = await this.db
      .insert(notificaciones)
      .values({ ...notificacion.datos })
      .onConflictDoNothing({ target: [notificaciones.usuarioId, notificaciones.tipo, notificaciones.claveEvento] })
      .returning({ id: notificaciones.id });

    return insertadas.length === 1;
  }

  async guardar(notificacion: Notificacion): Promise<void> {
    const { id, estado, fechaLectura } = notificacion.datos;

    await this.db.update(notificaciones).set({ estado, fechaLectura }).where(eq(notificaciones.id, id));
  }

  async buscar(id: string, usuarioId: string): Promise<Notificacion | null> {
    const [fila] = await this.db
      .select()
      .from(notificaciones)
      .where(and(eq(notificaciones.id, id), eq(notificaciones.usuarioId, usuarioId)));

    return fila ? new Notificacion(fila) : null;
  }

  async listar(usuarioId: string, { vista, tipo, antesDe, limite }: ListarNotificacionesQuery): Promise<PaginaNotificaciones> {
    const filas = await this.db
      .select()
      .from(notificaciones)
      .where(
        and(
          eq(notificaciones.usuarioId, usuarioId),
          inArray(notificaciones.estado, ESTADOS_POR_VISTA[vista]),
          tipo ? eq(notificaciones.tipo, tipo) : undefined,
          // Compared inside the database: a JavaScript date would drop the microseconds and skip or repeat a row.
          antesDe
            ? sql`(${notificaciones.fechaEmision}, ${notificaciones.id}) < (select cursor.fecha_emision, cursor.id from notificaciones cursor where cursor.id = ${antesDe} and cursor.usuario_id = ${usuarioId})`
            : undefined,
        ),
      )
      .orderBy(desc(notificaciones.fechaEmision), desc(notificaciones.id))
      .limit(limite + 1);
    const items = filas.slice(0, limite);

    return { items: items.map((fila) => new Notificacion(fila)), siguiente: filas.length > limite ? (items.at(-1)?.id ?? null) : null };
  }

  async contarNoLeidas(usuarioId: string): Promise<number> {
    const [fila] = await this.db
      .select({ total: count() })
      .from(notificaciones)
      .where(and(eq(notificaciones.usuarioId, usuarioId), eq(notificaciones.estado, "Entregada")));

    return fila?.total ?? 0;
  }

  async marcarTodasLeidas(usuarioId: string, ahora: Date): Promise<void> {
    await this.db
      .update(notificaciones)
      .set({ estado: "Leída", fechaLectura: ahora })
      .where(and(eq(notificaciones.usuarioId, usuarioId), eq(notificaciones.estado, "Entregada")));
  }

  async listarPendientes(antesDe: Date): Promise<Notificacion[]> {
    const filas = await this.db
      .select()
      .from(notificaciones)
      .where(and(eq(notificaciones.estado, "Pendiente"), lt(notificaciones.fechaEmision, antesDe)));

    return filas.map((fila) => new Notificacion(fila));
  }

  async registrarEmail(id: string, { estado, intentos, proximoEnvio }: ResultadoEmail): Promise<void> {
    await this.db.update(notificaciones).set({ estadoEmail: estado, intentosEmail: intentos, proximoEnvioEmail: proximoEnvio }).where(eq(notificaciones.id, id));
  }

  async listarEmailsPendientes(ahora: Date, limite: number): Promise<EmailPendiente[]> {
    const filas = await this.db
      .select({ notificacion: notificaciones, destinatario: usuarios.email })
      .from(notificaciones)
      .innerJoin(usuarios, eq(notificaciones.usuarioId, usuarios.id))
      .where(and(eq(notificaciones.estadoEmail, "Pendiente"), lte(notificaciones.proximoEnvioEmail, ahora)))
      .orderBy(asc(notificaciones.proximoEnvioEmail))
      .limit(limite);

    return filas.map((fila) => ({ notificacion: new Notificacion(fila.notificacion), destinatario: fila.destinatario, intentos: fila.notificacion.intentosEmail }));
  }
}
